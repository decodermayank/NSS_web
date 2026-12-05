import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import crypto from "crypto"
import bcrypt from "bcryptjs"
import QRCode from "qrcode"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import Event from "@/models/Event"
import EventRegistration from "@/models/EventRegistration"
import User from "@/models/User"
import { sendEventQRPassEmail } from "@/lib/email"

function generateTicketCode() {
  return `GBU-NSS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`
}

export async function POST(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    const body = await request.json()
    const { eventId, volunteerDutyRole, studentDetails } = body

    if (!eventId) {
      return NextResponse.json({ success: false, message: "Event ID is required" }, { status: 400 })
    }

    await dbConnect()
    const event = await Event.findById(eventId)
    if (!event) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 })
    }

    if (event.maxParticipants && event.currentParticipants >= event.maxParticipants) {
      return NextResponse.json({ success: false, message: "Event registration is full" }, { status: 400 })
    }

    let user: any = null
    let participantType: "volunteer" | "student" = "student"
    const hasStudentDetails = Boolean(studentDetails && studentDetails.email)

    const isVolunteerRole = (r?: string) => r === "volunteer" || r === "admin" || r === "sub-admin"

    if (!hasStudentDetails && session?.user?.id && isVolunteerRole(session.user.role)) {
      user = await User.findById(session.user.id)
      participantType = "volunteer"
    } else {
      const s = studentDetails || {}
      if (!s.name || !s.email || !s.rollNo || !s.school) {
        return NextResponse.json(
          { success: false, message: "Name, Email, Roll No, and School are required for student registration." },
          { status: 400 },
        )
      }

      const normalizedEmail = String(s.email).trim().toLowerCase()
      user = await User.findOne({ email: normalizedEmail })

      if (!user) {
        const randomPass = await bcrypt.hash(crypto.randomBytes(12).toString("hex"), 10)
        user = await User.create({
          name: String(s.name).trim(),
          email: normalizedEmail,
          password: randomPass,
          role: "student",
          status: "accepted",
          phone: s.phone ? String(s.phone).trim() : "",
          rollNo: String(s.rollNo).trim(),
          school: String(s.school).trim(),
          semester: s.semester ? String(s.semester).trim() : "",
        })
      } else if (user.role === "student" || user.role === "user") {
        user.rollNo = String(s.rollNo).trim()
        user.school = String(s.school).trim()
        if (s.semester) user.semester = String(s.semester).trim()
        if (s.phone) user.phone = String(s.phone).trim()
        await user.save()
      } else {
        // Existing volunteer registering via email
        participantType = "volunteer"
      }
    }

    let registration = await EventRegistration.findOne({
      volunteerId: user._id,
      eventId: event._id,
    })

    if (registration && registration.registrationStatus === "registered" && registration.ticketCode) {
      const qrDataUrl = await QRCode.toDataURL(registration.ticketCode, { width: 320, margin: 2 })
      return NextResponse.json({
        success: true,
        alreadyRegistered: true,
        registration,
        ticketCode: registration.ticketCode,
        qrDataUrl,
        eventTitle: event.title,
        participantName: user.name,
        participantEmail: user.email,
      })
    }

    const ticketCode = registration?.ticketCode || generateTicketCode()

    if (!registration) {
      registration = await EventRegistration.create({
        volunteerId: user._id,
        eventId: event._id,
        registrationStatus: "registered",
        participantType,
        volunteerDutyRole: "participant",
        studentDetails: participantType === "student" ? studentDetails : undefined,
        ticketCode,
      })
      await Event.findByIdAndUpdate(event._id, { $inc: { currentParticipants: 1 } })
    } else {
      registration.registrationStatus = "registered"
      registration.participantType = participantType
      registration.ticketCode = ticketCode
      if (participantType === "volunteer" && volunteerDutyRole) {
        registration.volunteerDutyRole = volunteerDutyRole
      }
      if (participantType === "student" && studentDetails) {
        registration.studentDetails = studentDetails
      }
      await registration.save()
    }

    const [qrDataUrl, qrBuffer] = await Promise.all([
      QRCode.toDataURL(ticketCode, { width: 320, margin: 2 }),
      QRCode.toBuffer(ticketCode, { width: 360, margin: 2 }),
    ])

    // Send confirmation email with inline QR code image
    let emailSent = false
    if (user?.email) {
      try {
        await sendEventQRPassEmail(user.email, user.name, event.title, ticketCode, qrBuffer, {
          eventDate: event.eventDate,
          location: event.location,
        })
        emailSent = true
      } catch (e) {
        console.error("QR pass email error:", e)
      }
    }

    return NextResponse.json({
      success: true,
      registration,
      ticketCode,
      qrDataUrl,
      eventTitle: event.title,
      participantName: user.name,
      participantEmail: user.email,
      emailSent,
    })
  } catch (err: any) {
    console.error("POST /api/public/events/register error:", err)
    return NextResponse.json({ success: false, message: err.message || "Registration failed" }, { status: 500 })
  }
}
