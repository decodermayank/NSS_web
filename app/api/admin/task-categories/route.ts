import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import TaskCategory from "@/models/TaskCategory"
import { requireAdminSession } from "@/lib/adminGuard"

const DEFAULT_TASK_CATEGORIES = [
  // Pre-Event
  {
    name: "Event Planning & Logistics",
    phase: "pre_event",
    description: "Venue booking, permissions, equipment checklist, and schedule coordination",
    defaultHours: 2,
    defaultPoints: 20,
    sortOrder: 1,
  },
  {
    name: "Poster, Reel & Outreach",
    phase: "pre_event",
    description: "Designing promotional posters, reels, and campus awareness campaigns",
    defaultHours: 2,
    defaultPoints: 25,
    sortOrder: 2,
  },
  {
    name: "Registration & Volunteer Desk Prep",
    phase: "pre_event",
    description: "Preparing participant lists, kits, and check-in desks before event day",
    defaultHours: 1.5,
    defaultPoints: 15,
    sortOrder: 3,
  },
  // Event Execution
  {
    name: "On-Ground Crowd & Stage Management",
    phase: "during_event",
    description: "Managing attendees, seating, stage flow, and guest hospitality",
    defaultHours: 4,
    defaultPoints: 35,
    sortOrder: 1,
  },
  {
    name: "QR Check-In & Attendance Desk",
    phase: "during_event",
    description: "Scanning student QR passes, verifying volunteer check-ins, and guiding guests",
    defaultHours: 3,
    defaultPoints: 25,
    sortOrder: 2,
  },
  {
    name: "Live Photography & Media Coverage",
    phase: "during_event",
    description: "Capturing high-res photos, short clips, and live stories during the event",
    defaultHours: 3,
    defaultPoints: 30,
    sortOrder: 3,
  },
  // Post-Event
  {
    name: "Event Report & Documentation",
    phase: "post_event",
    description: "Drafting the official NSS event summary, attendance stats, and impact notes",
    defaultHours: 2,
    defaultPoints: 25,
    sortOrder: 1,
  },
  {
    name: "Post-Event Highlight Reel & Press Note",
    phase: "post_event",
    description: "Editing recap reels, thank-you posts, and campus newsletter write-ups",
    defaultHours: 2,
    defaultPoints: 25,
    sortOrder: 2,
  },
  {
    name: "Inventory Wrap-up & Feedback Analysis",
    phase: "post_event",
    description: "Returning borrowed equipment and summarizing participant feedback",
    defaultHours: 1.5,
    defaultPoints: 15,
    sortOrder: 3,
  },
] as const

export async function GET() {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    await dbConnect()
    const count = await TaskCategory.countDocuments()
    if (count === 0) {
      await TaskCategory.insertMany(DEFAULT_TASK_CATEGORIES)
    }

    const categories = await TaskCategory.find().sort({ phase: 1, sortOrder: 1, name: 1 }).lean()
    return NextResponse.json({ success: true, categories })
  } catch (err: any) {
    console.error("GET /api/admin/task-categories error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load categories" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    const body = await request.json()
    const { name, phase, description, defaultHours, defaultPoints, sortOrder } = body

    if (!name || !phase) {
      return NextResponse.json({ success: false, message: "Name and phase are required" }, { status: 400 })
    }

    await dbConnect()
    const category = await TaskCategory.create({
      name: String(name).trim(),
      phase,
      description: description ? String(description).trim() : "",
      defaultHours: Number(defaultHours ?? 2),
      defaultPoints: Number(defaultPoints ?? 20),
      sortOrder: Number(sortOrder ?? 0),
      isActive: true,
    })

    return NextResponse.json({ success: true, category }, { status: 201 })
  } catch (err: any) {
    console.error("POST /api/admin/task-categories error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to create category" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    const body = await request.json()
    const { id, name, phase, description, defaultHours, defaultPoints, isActive, sortOrder } = body
    if (!id) {
      return NextResponse.json({ success: false, message: "Category ID is required" }, { status: 400 })
    }

    await dbConnect()
    const update: Record<string, unknown> = {}
    if (name !== undefined) update.name = String(name).trim()
    if (phase !== undefined) update.phase = phase
    if (description !== undefined) update.description = String(description).trim()
    if (defaultHours !== undefined) update.defaultHours = Number(defaultHours)
    if (defaultPoints !== undefined) update.defaultPoints = Number(defaultPoints)
    if (isActive !== undefined) update.isActive = Boolean(isActive)
    if (sortOrder !== undefined) update.sortOrder = Number(sortOrder)

    const category = await TaskCategory.findByIdAndUpdate(id, update, { new: true })
    if (!category) {
      return NextResponse.json({ success: false, message: "Category not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, category })
  } catch (err: any) {
    console.error("PATCH /api/admin/task-categories error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to update category" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    const id = request.nextUrl.searchParams.get("id")
    if (!id) {
      return NextResponse.json({ success: false, message: "Category ID is required" }, { status: 400 })
    }

    await dbConnect()
    const deleted = await TaskCategory.findByIdAndDelete(id)
    if (!deleted) {
      return NextResponse.json({ success: false, message: "Category not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, message: "Category deleted" })
  } catch (err: any) {
    console.error("DELETE /api/admin/task-categories error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to delete category" }, { status: 500 })
  }
}
