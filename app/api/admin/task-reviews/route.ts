import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import dbConnect from "@/lib/mongodb"
import { requireAdminSession } from "@/lib/adminGuard"
import { getPortalConfig } from "@/lib/portalConfig"
import { awardDualCredit } from "@/lib/credits"
import EventTask from "@/models/EventTask"
import TaskSubmission from "@/models/TaskSubmission"
import AuditLog from "@/models/AuditLog"

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    const statusFilter = request.nextUrl.searchParams.get("status") || "all"
    await dbConnect()

    const query: Record<string, unknown> = {}
    if (statusFilter === "pending_review") {
      query.reviewStatus = "pending_review"
    } else if (statusFilter === "applied") {
      query.applicationStatus = "applied"
    } else if (statusFilter === "approved") {
      query.reviewStatus = "approved"
    }

    const [submissions, config] = await Promise.all([
      TaskSubmission.find(query)
        .populate("taskId", "title phase serviceHours excellencePoints deadline maxVolunteers assignedCount")
        .populate("eventId", "title eventDate")
        .populate("volunteerId", "name email rollNo school")
        .sort({ updatedAt: -1 })
        .limit(150)
        .lean(),
      getPortalConfig(),
    ])

    return NextResponse.json({
      success: true,
      submissions,
      rubricWeights: config.rubricWeights,
    })
  } catch (err: any) {
    console.error("GET /api/admin/task-reviews error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load review queue" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { error, session } = await requireAdminSession()
    if (error) return error

    const body = await request.json()
    const { submissionId, action, rubricScores, reviewStatus, reviewFeedback, extensionApproved } = body
    if (!submissionId || !action) {
      return NextResponse.json({ success: false, message: "submissionId and action are required" }, { status: 400 })
    }

    await dbConnect()
    const submission = await TaskSubmission.findById(submissionId)
    if (!submission) {
      return NextResponse.json({ success: false, message: "Submission not found" }, { status: 404 })
    }

    const task = await EventTask.findById(submission.taskId)
    if (!task) {
      return NextResponse.json({ success: false, message: "Associated task not found" }, { status: 404 })
    }

    if (action === "approve_application") {
      if (submission.applicationStatus === "assigned") {
        return NextResponse.json({ success: true, submission })
      }
      if (task.assignedCount >= task.maxVolunteers) {
        return NextResponse.json({ success: false, message: "Task slots are already full" }, { status: 400 })
      }
      submission.applicationStatus = "assigned"
      await submission.save()

      await EventTask.findByIdAndUpdate(task._id, {
        $addToSet: { assignedTo: submission.volunteerId },
        $inc: { assignedCount: 1 },
        $set: { status: "in_progress" },
      })

      return NextResponse.json({ success: true, submission })
    }

    if (action === "reject_application") {
      submission.applicationStatus = "rejected"
      submission.reviewFeedback = reviewFeedback || "Application not selected for this slot"
      await submission.save()
      return NextResponse.json({ success: true, submission })
    }

    if (action === "evaluate") {
      const config = await getPortalConfig()
      const w = config.rubricWeights
      const scores = rubricScores || {
        completion: 80,
        timeliness: submission.isLate && !extensionApproved ? 50 : 90,
        quality: 80,
        initiative: 80,
        teamwork: 80,
      }

      const finalScore = Math.round(
        (Number(scores.completion) * w.completion +
          Number(scores.timeliness) * w.timeliness +
          Number(scores.quality) * w.quality +
          Number(scores.initiative) * w.initiative +
          Number(scores.teamwork) * w.teamwork) /
          100,
      )

      const nextStatus = reviewStatus || "approved"
      submission.rubricScores = scores
      submission.finalScore = finalScore
      submission.reviewStatus = nextStatus
      submission.reviewFeedback = reviewFeedback || ""
      submission.extensionApproved = Boolean(extensionApproved)
      submission.reviewedBy = new mongoose.Types.ObjectId(session.user.id)
      submission.reviewedAt = new Date()

      let creditResult = null

      if (nextStatus === "approved") {
        // Scale points slightly by finalScore (minimum 60% if approved, up to 100%)
        const scoreFactor = Math.max(0.6, Math.min(1, finalScore / 100))
        const pointsToAward = Math.round(task.excellencePoints * scoreFactor)
        const hoursToAward = task.serviceHours

        const extraBadges: string[] = []
        if (finalScore >= 95) extraBadges.push("perfect_100")

        // Check phase milestone badges
        const approvedPhaseCount = await TaskSubmission.countDocuments({
          volunteerId: submission.volunteerId,
          reviewStatus: "approved",
        })
        if (task.phase === "pre_event" && approvedPhaseCount >= 2) extraBadges.push("pre_event_pro")
        if (task.phase === "during_event" && approvedPhaseCount >= 2) extraBadges.push("execution_star")
        if (task.phase === "post_event" && approvedPhaseCount >= 2) extraBadges.push("post_event_chronicler")

        creditResult = await awardDualCredit({
          userId: submission.volunteerId,
          source: "event_task",
          sourceId: submission._id,
          category: "task",
          points: pointsToAward,
          hours: hoursToAward,
          description: `Completed ${task.phase.replace("_", " ")} task: ${task.title} (Score: ${finalScore}/100)`,
          actorId: session.user.id,
          actorRole: session.user.role,
          extraBadges,
        })

        submission.hoursAwarded = creditResult.hoursAwarded
        submission.pointsAwarded = creditResult.pointsAwarded
      }

      await submission.save()

      await AuditLog.create({
        actorId: new mongoose.Types.ObjectId(session.user.id),
        actorRole: session.user.role,
        action: `TASK_REVIEW_${nextStatus.toUpperCase()}`,
        targetType: "TaskSubmission",
        targetId: submission._id.toString(),
        details: `Evaluated "${task.title}" as ${nextStatus} with score ${finalScore}/100`,
      })

      return NextResponse.json({
        success: true,
        submission,
        creditResult,
      })
    }

    return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 })
  } catch (err: any) {
    console.error("PATCH /api/admin/task-reviews error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to review submission" }, { status: 500 })
  }
}
