import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import dbConnect from "@/lib/mongodb"
import { requireAdminSession } from "@/lib/adminGuard"
import { awardDualCredit } from "@/lib/credits"
import EventRegistration from "@/models/EventRegistration"
import Event from "@/models/Event"
import VolunteerEvent from "@/models/VolunteerEvent"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    await dbConnect()
    const recentCheckIns = await EventRegistration.find({ attended: true })
      .populate("volunteerId", "name email role rollNo school")
      .populate("eventId", "title eventDate")
      .sort({ attendedAt: -1 })
      .limit(20)
      .lean()

    return NextResponse.json({ success: true, recentCheckIns })
  } catch (err: any) {
    console.error("GET /api/admin/scanner error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load check-ins" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { error, session } = await requireAdminSession()
    if (error) return error

    const body = await request.json()
    const rawCode = String(body.ticketCode || "").trim().toUpperCase()
    if (!rawCode) {
      return NextResponse.json({ success: false, message: "Ticket code is required" }, { status: 400 })
    }

    await dbConnect()
    const registration = await EventRegistration.findOne({ ticketCode: rawCode })
      .populate("volunteerId", "name email role rollNo school")
      .populate("eventId", "title nssHours xpReward projectId")

    if (!registration) {
      return NextResponse.json({ success: false, message: `Invalid ticket code: ${rawCode}` }, { status: 404 })
    }

    if (registration.attended) {
      return NextResponse.json({
        success: false,
        duplicate: true,
        message: `Already checked in at ${new Date(registration.attendedAt!).toLocaleTimeString()}`,
        participant: registration.volunteerId,
        event: registration.eventId,
      }, { status: 409 })
    }

    registration.attended = true
    registration.attendedAt = new Date()
    registration.checkedInBy = new mongoose.Types.ObjectId(session.user.id)
    await registration.save()

    const eventDoc: any = registration.eventId
    const userDoc: any = registration.volunteerId

    // For enrolled NSS volunteers, automatically mark VolunteerEvent as completed & approved
    // so official NSS service hours are credited immediately without requiring a selfie/geolocation upload.
    if (registration.participantType === "volunteer" && eventDoc?.projectId) {
      const now = new Date()
      await VolunteerEvent.findOneAndUpdate(
        { volunteerId: userDoc._id, eventId: eventDoc._id },
        {
          $setOnInsert: {
            volunteerId: userDoc._id,
            eventId: eventDoc._id,
            projectId: eventDoc.projectId,
            startTime: now,
          },
          $set: {
            endTime: now,
            status: "completed",
            hoursWorked: eventDoc.nssHours ?? 0,
            pendingHours: 0,
            reviewStatus: "approved",
            reviewNotes: "Auto-verified via Admin QR Pass Scan",
            reviewedBy: new mongoose.Types.ObjectId(session.user.id),
            reviewedAt: now,
          },
        },
        { upsert: true, new: true },
      )
    }

    const creditResult = await awardDualCredit({
      userId: userDoc._id,
      source: "event_qr",
      sourceId: registration._id,
      category: "event",
      points: eventDoc?.xpReward ?? 20,
      hours: registration.participantType === "volunteer" ? (eventDoc?.nssHours ?? 0) : 0,
      description: `QR Check-in: ${eventDoc?.title || "Campus Event"}`,
      actorId: session.user.id,
      actorRole: session.user.role,
    })

    return NextResponse.json({
      success: true,
      message: `Checked in ${userDoc.name}!`,
      participant: userDoc,
      participantType: registration.participantType,
      event: eventDoc,
      creditResult,
    })
  } catch (err: any) {
    console.error("POST /api/admin/scanner error:", err)
    return NextResponse.json({ success: false, message: err.message || "Scan failed" }, { status: 500 })
  }
}
