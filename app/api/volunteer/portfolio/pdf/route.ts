import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import mongoose from "mongoose"
import { PDFDocument, StandardFonts, rgb } from "pdf-lib"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import User from "@/models/User"
import VolunteerPoints from "@/models/VolunteerPoints"
import TaskSubmission from "@/models/TaskSubmission"
import EventRegistration from "@/models/EventRegistration"
import { computeLevelFromXp } from "@/lib/gamification"

export async function GET() {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    await dbConnect()
    const userObjId = new mongoose.Types.ObjectId(session.user.id)

    const [user, vp, approvedTasks, attendedEvents] = await Promise.all([
      User.findById(userObjId).lean(),
      VolunteerPoints.findOne({ volunteerId: userObjId }).lean(),
      TaskSubmission.find({ volunteerId: userObjId, reviewStatus: "approved" })
        .populate("taskId", "title phase")
        .lean(),
      EventRegistration.find({ volunteerId: userObjId, attended: true })
        .populate("eventId", "title eventDate")
        .lean(),
    ])

    const pdfDoc = await PDFDocument.create()
    const page = pdfDoc.addPage([595, 842])
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)

    let y = 790
    page.drawText("GAUTAM BUDDHA UNIVERSITY - NSS", {
      x: 50,
      y,
      size: 16,
      font: fontBold,
      color: rgb(0.1, 0.2, 0.45),
    })
    y -= 24
    page.drawText("Official Annual NSS Service Portfolio", {
      x: 50,
      y,
      size: 13,
      font: fontBold,
      color: rgb(0.15, 0.15, 0.15),
    })
    y -= 28

    const u: any = user || {}
    const xp = u.xp || (vp as any)?.totalPoints || 0
    const lvl = computeLevelFromXp(xp)

    const lines = [
      `Name: ${u.name || "NSS Volunteer"}`,
      `Email: ${u.email || ""}`,
      `Roll No: ${u.rollNo || "N/A"} | School: ${u.school || "GBU"}`,
      `Level: Lv.${lvl.level} (${lvl.name}) | Total Excellence Points: ${(vp as any)?.totalPoints || 0}`,
      `Verified Tasks Completed: ${approvedTasks.length} | Verified Events Attended: ${attendedEvents.length}`,
      `Badges Earned: ${(u.badges || []).length}`,
    ]

    for (const line of lines) {
      page.drawText(line, { x: 50, y, size: 10.5, font: fontRegular, color: rgb(0.2, 0.2, 0.2) })
      y -= 18
    }

    y -= 14
    page.drawText("Verified Lifecycle Tasks:", { x: 50, y, size: 12, font: fontBold, color: rgb(0.1, 0.2, 0.45) })
    y -= 18
    for (const t of approvedTasks.slice(0, 12) as any[]) {
      if (y < 80) break
      page.drawText(
        `- ${t.taskId?.title || "Task"} (${t.hoursAwarded || 0}h, ${t.pointsAwarded || 0} pts, Score ${t.finalScore || 0}/100)`,
        { x: 55, y, size: 9.5, font: fontRegular, color: rgb(0.2, 0.2, 0.2) },
      )
      y -= 15
    }

    y -= 14
    if (y > 120) {
      page.drawText("Verified Campus Events:", { x: 50, y, size: 12, font: fontBold, color: rgb(0.1, 0.2, 0.45) })
      y -= 18
      for (const ev of attendedEvents.slice(0, 12) as any[]) {
        if (y < 60) break
        const dt = ev.eventId?.eventDate ? new Date(ev.eventId.eventDate).toLocaleDateString() : ""
        page.drawText(`- ${ev.eventId?.title || "Event"} (${dt})`, {
          x: 55,
          y,
          size: 9.5,
          font: fontRegular,
          color: rgb(0.2, 0.2, 0.2),
        })
        y -= 15
      }
    }

    page.drawText(`Generated on ${new Date().toLocaleDateString()} via GBU NSS Portal`, {
      x: 50,
      y: 35,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.45, 0.45, 0.45),
    })

    const pdfBytes = await pdfDoc.save()
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="NSS-Portfolio-${(u.name || "Volunteer").replace(/\s+/g, "_")}.pdf"`,
      },
    })
  } catch (err: any) {
    console.error("GET /api/volunteer/portfolio/pdf error:", err)
    return NextResponse.json({ success: false, message: err.message || "PDF generation failed" }, { status: 500 })
  }
}
