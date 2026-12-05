import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import mongoose from "mongoose"
import { PDFDocument, StandardFonts, rgb } from "pdf-lib"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import MonthlyAward from "@/models/MonthlyAward"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, message: "Invalid award ID" }, { status: 400 })
    }

    await dbConnect()
    const award: any = await MonthlyAward.findById(id).lean()
    if (!award || award.status !== "published") {
      return NextResponse.json({ success: false, message: "Published award not found" }, { status: 404 })
    }

    const isAdmin = session.user.role === "admin" || session.user.role === "sub-admin"
    const isWinner = award.winnerId && award.winnerId.toString() === session.user.id.toString()
    if (!isAdmin && !isWinner) {
      return NextResponse.json(
        { success: false, message: "Forbidden: only the award winner or an admin can download this certificate" },
        { status: 403 },
      )
    }

    const pdfDoc = await PDFDocument.create()
    const page = pdfDoc.addPage([842, 595]) // Landscape A4
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)

    // Border
    page.drawRectangle({
      x: 24,
      y: 24,
      width: 794,
      height: 547,
      borderColor: rgb(0.15, 0.25, 0.55),
      borderWidth: 3,
    })

    page.drawText("GAUTAM BUDDHA UNIVERSITY - NATIONAL SERVICE SCHEME (NSS)", {
      x: 110,
      y: 500,
      size: 16,
      font: fontBold,
      color: rgb(0.12, 0.22, 0.5),
    })

    page.drawText("CERTIFICATE OF EXCELLENCE", {
      x: 235,
      y: 445,
      size: 26,
      font: fontBold,
      color: rgb(0.75, 0.55, 0.1),
    })

    page.drawText("This certificate is proudly presented to", {
      x: 300,
      y: 390,
      size: 13,
      font: fontRegular,
      color: rgb(0.25, 0.25, 0.25),
    })

    page.drawText(award.winnerName || "NSS Volunteer", {
      x: 260,
      y: 340,
      size: 26,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.15),
    })

    const categoryTitle = String(award.category || "Volunteer of the Month")
      .replace(/_/g, " ")
      .toUpperCase()

    page.drawText(`Awarded: ${categoryTitle} (${award.monthKey})`, {
      x: 215,
      y: 285,
      size: 14,
      font: fontBold,
      color: rgb(0.15, 0.25, 0.55),
    })

    page.drawText(award.citation || "For exemplary dedication, leadership, and community service.", {
      x: 120,
      y: 240,
      size: 11.5,
      font: fontRegular,
      color: rgb(0.3, 0.3, 0.3),
    })

    page.drawText(`Unit ${award.unitNo || "1"} • ${award.school || "GBU"} • Score: ${award.scoreBreakdown?.totalScore || 0}/100`, {
      x: 245,
      y: 195,
      size: 11,
      font: fontRegular,
      color: rgb(0.35, 0.35, 0.4),
    })

    page.drawText("Programme Officer, NSS GBU", {
      x: 560,
      y: 80,
      size: 12,
      font: fontBold,
      color: rgb(0.15, 0.15, 0.2),
    })

    const bytes = await pdfDoc.save()
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="NSS-Award-${award.monthKey}-${award.category}.pdf"`,
      },
    })
  } catch (err: any) {
    console.error("GET /api/public/spotlight/[id]/certificate error:", err)
    return NextResponse.json({ success: false, message: err.message || "PDF failed" }, { status: 500 })
  }
}
