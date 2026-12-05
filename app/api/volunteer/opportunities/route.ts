import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import mongoose from "mongoose"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import EventTask from "@/models/EventTask"
import TaskSubmission from "@/models/TaskSubmission"
import { getPortalConfig } from "@/lib/portalConfig"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    await dbConnect()
    const userObjId = new mongoose.Types.ObjectId(session.user.id)

    const [tasks, mySubmissions, config] = await Promise.all([
      EventTask.find({ status: { $in: ["open", "in_progress"] } })
        .populate("eventId", "title eventDate location status")
        .populate("categoryId", "name phase")
        .sort({ deadline: 1 })
        .lean(),
      TaskSubmission.find({ volunteerId: userObjId })
        .populate("taskId", "title phase serviceHours excellencePoints deadline status")
        .populate("eventId", "title eventDate")
        .sort({ updatedAt: -1 })
        .lean(),
      getPortalConfig(),
    ])

    const activeTaskCount = mySubmissions.filter(
      (s: any) =>
        (s.applicationStatus === "assigned" || s.applicationStatus === "applied") &&
        s.reviewStatus !== "approved" &&
        s.reviewStatus !== "rejected",
    ).length

    return NextResponse.json({
      success: true,
      tasks,
      mySubmissions,
      fairness: {
        activeTaskCount,
        maxActiveTasksPerVolunteer: config.antiMonopoly.maxActiveTasksPerVolunteer,
      },
    })
  } catch (err: any) {
    console.error("GET /api/volunteer/opportunities error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load opportunities" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    const role = session.user.role
    if (role === "student") {
      return NextResponse.json(
        { success: false, message: "Task Marketplace is reserved for enrolled NSS Volunteers." },
        { status: 403 },
      )
    }

    const body = await request.json()
    const { action, taskId, applicationNote, deliverables, submissionNote } = body
    if (!action || !taskId) {
      return NextResponse.json({ success: false, message: "action and taskId are required" }, { status: 400 })
    }

    await dbConnect()
    const userObjId = new mongoose.Types.ObjectId(session.user.id)
    const task = await EventTask.findById(taskId)
    if (!task) {
      return NextResponse.json({ success: false, message: "Task not found" }, { status: 404 })
    }

    if (action === "apply") {
      const existing = await TaskSubmission.findOne({ taskId: task._id, volunteerId: userObjId })
      if (existing && existing.applicationStatus !== "withdrawn") {
        return NextResponse.json({ success: false, message: "You have already applied for this task" }, { status: 400 })
      }

      if (task.assignedCount >= task.maxVolunteers) {
        return NextResponse.json({ success: false, message: "All slots for this task are filled" }, { status: 400 })
      }

      const config = await getPortalConfig()
      const activeCount = await TaskSubmission.countDocuments({
        volunteerId: userObjId,
        applicationStatus: { $in: ["applied", "assigned"] },
        reviewStatus: { $nin: ["approved", "rejected"] },
      })

      if (activeCount >= config.antiMonopoly.maxActiveTasksPerVolunteer) {
        return NextResponse.json(
          {
            success: false,
            message: `Fairness limit reached: maximum ${config.antiMonopoly.maxActiveTasksPerVolunteer} active tasks allowed at once.`,
          },
          { status: 400 },
        )
      }

      // High-value cooldown check
      if (task.isHighValue && config.antiMonopoly.highValueCooldownDays > 0) {
        const cutoff = new Date()
        cutoff.setDate(cutoff.getDate() - config.antiMonopoly.highValueCooldownDays)
        const recentHighValue = await TaskSubmission.findOne({
          volunteerId: userObjId,
          reviewStatus: "approved",
          reviewedAt: { $gte: cutoff },
        }).populate("taskId", "isHighValue")
        if ((recentHighValue?.taskId as any)?.isHighValue) {
          return NextResponse.json(
            {
              success: false,
              message: `Cooldown active: please wait ${config.antiMonopoly.highValueCooldownDays} days between high-value tasks.`,
            },
            { status: 400 },
          )
        }
      }

      // Open marketplace tasks auto-assign if slots are open
      const autoAssign = task.allocationMode === "open"
      const submission = await TaskSubmission.findOneAndUpdate(
        { taskId: task._id, volunteerId: userObjId },
        {
          taskId: task._id,
          eventId: task.eventId,
          volunteerId: userObjId,
          applicationStatus: autoAssign ? "assigned" : "applied",
          applicationNote: applicationNote ? String(applicationNote).trim() : "",
          reviewStatus: "not_submitted",
        },
        { upsert: true, new: true },
      )

      if (autoAssign) {
        await EventTask.findByIdAndUpdate(task._id, {
          $addToSet: { assignedTo: userObjId },
          $inc: { assignedCount: 1 },
          $set: { status: "in_progress" },
        })
      }

      return NextResponse.json({
        success: true,
        submission,
        message: autoAssign ? "Slot claimed! You are assigned to this task." : "Application submitted for review.",
      })
    }

    if (action === "submit") {
      const submission = await TaskSubmission.findOne({ taskId: task._id, volunteerId: userObjId })
      if (!submission || submission.applicationStatus !== "assigned") {
        return NextResponse.json({ success: false, message: "You are not assigned to this task" }, { status: 400 })
      }

      const items = Array.isArray(deliverables) ? deliverables.filter((d: any) => d?.url) : []
      if (items.length === 0 && !submissionNote) {
        return NextResponse.json(
          { success: false, message: "Please attach at least one deliverable link/file or a completion note." },
          { status: 400 },
        )
      }

      const now = new Date()
      submission.deliverables = items.map((d: any) => ({
        type: d.type || "link",
        url: String(d.url).trim(),
        label: d.label ? String(d.label).trim() : "Deliverable",
        uploadedAt: now,
      }))
      submission.submissionNote = submissionNote ? String(submissionNote).trim() : ""
      submission.submittedAt = now
      submission.isLate = now > new Date(task.deadline)
      submission.reviewStatus = "pending_review"
      await submission.save()

      return NextResponse.json({
        success: true,
        submission,
        message: "Deliverable submitted for Programme Officer / Coordinator review.",
      })
    }

    if (action === "withdraw") {
      const submission = await TaskSubmission.findOne({ taskId: task._id, volunteerId: userObjId })
      if (!submission) {
        return NextResponse.json({ success: false, message: "Submission not found" }, { status: 404 })
      }
      if (submission.reviewStatus === "approved") {
        return NextResponse.json({ success: false, message: "Cannot withdraw an approved task" }, { status: 400 })
      }
      const wasAssigned = submission.applicationStatus === "assigned"
      submission.applicationStatus = "withdrawn"
      await submission.save()

      if (wasAssigned) {
        await EventTask.findByIdAndUpdate(task._id, {
          $pull: { assignedTo: userObjId },
          $inc: { assignedCount: -1 },
        })
      }
      return NextResponse.json({ success: true, message: "Withdrawn from task" })
    }

    return NextResponse.json({ success: false, message: "Invalid action" }, { status: 400 })
  } catch (err: any) {
    console.error("POST /api/volunteer/opportunities error:", err)
    return NextResponse.json({ success: false, message: err.message || "Operation failed" }, { status: 500 })
  }
}
