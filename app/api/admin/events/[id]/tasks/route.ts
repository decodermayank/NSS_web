import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import dbConnect from "@/lib/mongodb"
import { requireAdminSession } from "@/lib/adminGuard"
import Event from "@/models/Event"
import EventTask from "@/models/EventTask"
import TaskSubmission from "@/models/TaskSubmission"
import TaskCategory from "@/models/TaskCategory"
import AuditLog from "@/models/AuditLog"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    const { id } = await params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, message: "Invalid event ID" }, { status: 400 })
    }

    await dbConnect()
    const event = await Event.findById(id).lean()
    if (!event) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 })
    }

    const [tasks, submissions, categories] = await Promise.all([
      EventTask.find({ eventId: id })
        .populate("categoryId", "name phase")
        .populate("assignedTo", "name email")
        .sort({ phase: 1, deadline: 1 })
        .lean(),
      TaskSubmission.find({ eventId: id })
        .populate("volunteerId", "name email rollNo")
        .lean(),
      TaskCategory.find({ isActive: true }).sort({ phase: 1, sortOrder: 1 }).lean(),
    ])

    return NextResponse.json({
      success: true,
      event,
      tasks,
      submissions,
      categories,
    })
  } catch (err: any) {
    console.error("GET /api/admin/events/[id]/tasks error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load workspace" }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { error, session } = await requireAdminSession()
    if (error) return error

    const { id } = await params
    const body = await request.json()
    const {
      categoryId,
      title,
      description,
      phase,
      requiredSkills,
      maxVolunteers,
      isTeamTask,
      serviceHours,
      excellencePoints,
      priority,
      difficulty,
      startDate,
      deadline,
      allocationMode,
      assignedTo,
      isHighValue,
    } = body

    if (!title || !description || !phase || !deadline) {
      return NextResponse.json(
        { success: false, message: "Title, description, phase, and deadline are required" },
        { status: 400 },
      )
    }

    await dbConnect()
    const event = await Event.findById(id)
    if (!event) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 })
    }

    const assignedIds: string[] = Array.isArray(assignedTo) ? assignedTo : []
    const task = await EventTask.create({
      eventId: event._id,
      categoryId: categoryId || undefined,
      title: String(title).trim(),
      description: String(description).trim(),
      phase,
      requiredSkills: Array.isArray(requiredSkills)
        ? requiredSkills.map((s: string) => s.trim()).filter(Boolean)
        : [],
      maxVolunteers: Math.max(1, Number(maxVolunteers || 1)),
      assignedCount: allocationMode === "direct" ? assignedIds.length : 0,
      isTeamTask: Boolean(isTeamTask),
      serviceHours: Math.max(0, Number(serviceHours ?? 2)),
      excellencePoints: Math.max(0, Number(excellencePoints ?? 20)),
      priority: priority || "medium",
      difficulty: difficulty || "moderate",
      startDate: startDate ? new Date(startDate) : undefined,
      deadline: new Date(deadline),
      allocationMode: allocationMode || "open",
      assignedTo: allocationMode === "direct" ? assignedIds : [],
      status: allocationMode === "direct" && assignedIds.length > 0 ? "in_progress" : "open",
      isHighValue: Boolean(isHighValue),
      createdBy: new mongoose.Types.ObjectId(session.user.id),
    })

    if (allocationMode === "direct" && assignedIds.length > 0) {
      await Promise.all(
        assignedIds.map((vid) =>
          TaskSubmission.findOneAndUpdate(
            { taskId: task._id, volunteerId: vid },
            {
              $setOnInsert: {
                taskId: task._id,
                eventId: event._id,
                volunteerId: vid,
                applicationStatus: "assigned",
                reviewStatus: "not_submitted",
              },
            },
            { upsert: true, new: true },
          ),
        ),
      )
    }

    await AuditLog.create({
      actorId: new mongoose.Types.ObjectId(session.user.id),
      actorRole: session.user.role,
      action: "EVENT_TASK_CREATED",
      targetType: "EventTask",
      targetId: task._id.toString(),
      details: `Created ${phase} task "${task.title}" for event ${event.title}`,
    })

    return NextResponse.json({ success: true, task }, { status: 201 })
  } catch (err: any) {
    console.error("POST /api/admin/events/[id]/tasks error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to create task" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    const { id } = await params
    const body = await request.json()
    await dbConnect()

    if (body.checklistStatus) {
      const event = await Event.findByIdAndUpdate(
        id,
        { checklistStatus: body.checklistStatus },
        { new: true },
      )
      return NextResponse.json({ success: true, event })
    }

    if (body.taskId && body.status) {
      const task = await EventTask.findOneAndUpdate(
        { _id: body.taskId, eventId: id },
        { status: body.status },
        { new: true },
      )
      return NextResponse.json({ success: true, task })
    }

    return NextResponse.json({ success: false, message: "No valid update payload" }, { status: 400 })
  } catch (err: any) {
    console.error("PATCH /api/admin/events/[id]/tasks error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to update" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    const { id } = await params
    const taskId = request.nextUrl.searchParams.get("taskId")
    if (!taskId) {
      return NextResponse.json({ success: false, message: "taskId is required" }, { status: 400 })
    }

    await dbConnect()
    await EventTask.findOneAndDelete({ _id: taskId, eventId: id })
    await TaskSubmission.deleteMany({ taskId })

    return NextResponse.json({ success: true, message: "Task deleted" })
  } catch (err: any) {
    console.error("DELETE /api/admin/events/[id]/tasks error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to delete task" }, { status: 500 })
  }
}
