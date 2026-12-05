import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import mongoose from "mongoose"
import QRCode from "qrcode"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import Event from "@/models/Event"
import EventRegistration from "@/models/EventRegistration"

export const dynamic = "force-dynamic"

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params
    const cleanSlug = decodeURIComponent(slug || "").trim().toLowerCase()
    if (!cleanSlug) {
      return NextResponse.json({ success: false, message: "Event slug is required" }, { status: 400 })
    }

    const session = (await getServerSession(authOptions)) as any
    await dbConnect()

    const query: any = mongoose.Types.ObjectId.isValid(cleanSlug)
      ? { $or: [{ slug: cleanSlug }, { _id: cleanSlug }] }
      : { slug: cleanSlug }

    const event: any = await Event.findOne(query).populate("projectId", "name title").lean()
    if (!event) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 })
    }

    const isVolunteerOrAdmin = Boolean(session?.user?.id && session.user.role !== "student")
    const isPubliclyVisible =
      Boolean(event.isPublicRegistrationOpen) ||
      event.targetAudience === "open_to_all" ||
      event.targetAudience === "all_students"

    if (!isPubliclyVisible && !isVolunteerOrAdmin) {
      return NextResponse.json(
        { success: false, message: "This event is restricted to NSS volunteers. Please log in to view it." },
        { status: 403 },
      )
    }

    let myRegistration: any = null
    let myQrDataUrl: string | null = null
    if (session?.user?.id) {
      myRegistration = await EventRegistration.findOne({
        volunteerId: session.user.id,
        eventId: event._id,
      }).lean()

      if (myRegistration?.registrationStatus === "registered" && myRegistration?.ticketCode) {
        myQrDataUrl = await QRCode.toDataURL(myRegistration.ticketCode, { width: 320, margin: 2 })
      }
    }

    return NextResponse.json({
      success: true,
      event: {
        ...event,
        myRegistration,
        myQrDataUrl,
      },
    })
  } catch (err: any) {
    console.error("GET /api/public/events/[slug] error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load event" }, { status: 500 })
  }
}
