import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import crypto from "crypto"
import QRCode from "qrcode"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import EventRegistration from "@/models/EventRegistration"
import Event from "@/models/Event"
import User from "@/models/User"
import { sendEventQRPassEmail } from "@/lib/email"

export async function GET(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const eventId = searchParams.get("eventId")

    await dbConnect()

    if (eventId) {
      // Get registration for specific event
      const registration = await EventRegistration.findOne({
        volunteerId: session.user.id,
        eventId,
      }).lean()

      return NextResponse.json({ success: true, registration: registration || null })
    } else {
      // Get all registrations for volunteer
      const registrations = await EventRegistration.find({
        volunteerId: session.user.id,
      })
        .populate("eventId")
        .sort({ createdAt: -1 })
        .lean()

      return NextResponse.json({ success: true, registrations })
    }
  } catch (error) {
    console.error("Error fetching event registration:", error)
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { eventId, action, reason } = body // action: "register" | "decline" | "get_qr" | "resend_qr"

    if (!eventId || !action) {
      return NextResponse.json({ success: false, message: "Event ID and action are required" }, { status: 400 })
    }

    if (action === "decline" && !reason) {
      return NextResponse.json({ success: false, message: "Reason is required when declining" }, { status: 400 })
    }

    await dbConnect()

    // Verify event exists
    const event = await Event.findById(eventId)
    if (!event) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 })
    }

    // NOTE: Removed project-assignment checks so any volunteer can register for any event.

    // Check if registration already exists
    let registration = await EventRegistration.findOne({
      volunteerId: session.user.id,
      eventId,
    })

    if (registration) {
      if (action === "get_qr" || action === "resend_qr") {
        registration.registrationStatus = "registered"
        registration.participantType = "volunteer"
        if (!registration.ticketCode) {
          registration.ticketCode = `GBU-NSS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`
        }
        await registration.save()
      } else {
        // Update existing registration
        registration.registrationStatus = action === "register" ? "registered" : "declined"
        if (action === "decline") {
          registration.declineReason = reason
          registration.isDefaulter = false // Not a defaulter if they provided a reason
        } else {
          registration.declineReason = undefined
          registration.participantType = "volunteer"
          if (!registration.ticketCode) {
            registration.ticketCode = `GBU-NSS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`
          }
        }
        await registration.save()
      }
    } else {
      if (action === "decline") {
        registration = new EventRegistration({
          volunteerId: session.user.id,
          eventId,
          registrationStatus: "declined",
          declineReason: reason,
          participantType: "volunteer",
          isDefaulter: false,
        })
      } else {
        registration = new EventRegistration({
          volunteerId: session.user.id,
          eventId,
          registrationStatus: "registered",
          participantType: "volunteer",
          ticketCode: `GBU-NSS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          isDefaulter: false,
        })
      }
      await registration.save()
    }

    let qrDataUrl: string | undefined
    let emailSent = false
    let recipientEmail: string | undefined
    let emailError: string | undefined

    if (action !== "decline" && registration.ticketCode) {
      const [dataUrl, qrBuffer, dbUser] = await Promise.all([
        QRCode.toDataURL(registration.ticketCode, { width: 320, margin: 2 }),
        QRCode.toBuffer(registration.ticketCode, { width: 360, margin: 2 }),
        User.findById(session.user.id).select("name email").lean() as Promise<any>,
      ])
      qrDataUrl = dataUrl
      recipientEmail = dbUser?.email || session.user.email
      const recipientName = dbUser?.name || session.user.name || "Volunteer"

      if ((action === "register" || action === "resend_qr") && recipientEmail) {
        try {
          await sendEventQRPassEmail(
            recipientEmail,
            recipientName,
            event.title,
            registration.ticketCode,
            qrBuffer,
            { eventDate: event.eventDate, location: event.location },
          )
          emailSent = true
        } catch (e: any) {
          console.error("Volunteer QR pass email error:", e)
          emailError = e?.message || "Failed to send email"
        }
      }
    }

    return NextResponse.json({
      success: true,
      message:
        action === "decline"
          ? "Registration declined"
          : action === "resend_qr"
            ? emailSent
              ? `QR Pass sent to ${recipientEmail}`
              : emailError || "Could not send email"
            : "Successfully registered for event",
      registration,
      ticketCode: registration.ticketCode,
      qrDataUrl,
      emailSent,
      recipientEmail,
      emailError,
    })
  } catch (error) {
    console.error("Error processing event registration:", error)
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 })
  }
}

