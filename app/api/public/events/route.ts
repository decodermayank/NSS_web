import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import Event from "@/models/Event"
import EventRegistration from "@/models/EventRegistration"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const session = (await getServerSession(authOptions)) as any
    await dbConnect()

    const isVolunteerOrAdmin =
      session?.user?.id && session.user.role !== "student"

    const filter: Record<string, unknown> = {
      status: { $in: ["upcoming", "ongoing"] },
    }
    if (!isVolunteerOrAdmin) {
      filter.$or = [
        { isPublicRegistrationOpen: true },
        { targetAudience: { $in: ["open_to_all", "all_students"] } },
      ]
    }

    const events = await Event.find(filter)
      .populate("projectId", "name")
      .sort({ eventDate: 1 })
      .lean()

    let myRegMap: Record<string, any> = {}
    if (session?.user?.id) {
      const myRegs = await EventRegistration.find({
        volunteerId: session.user.id,
        eventId: { $in: events.map((e: any) => e._id) },
      }).lean()
      myRegMap = Object.fromEntries(myRegs.map((r: any) => [r.eventId.toString(), r]))
    }

    return NextResponse.json({
      success: true,
      events: events.map((e: any) => ({
        ...e,
        myRegistration: myRegMap[e._id.toString()] || null,
      })),
    })
  } catch (err: any) {
    console.error("GET /api/public/events error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load events" }, { status: 500 })
  }
}
