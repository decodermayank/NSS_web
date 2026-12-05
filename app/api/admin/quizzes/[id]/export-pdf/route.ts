import { NextRequest, NextResponse } from "next/server"
import { PDFDocument, StandardFonts, rgb } from "pdf-lib"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"
import { requireAdminSession } from "@/lib/adminGuard"

export const dynamic = "force-dynamic"

function formatDur(secs: number) {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

function safeLatin(text: string): string {
  return String(text || "").replace(/[^\u0020-\u00FF]/g, "")
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const { id } = await context.params
    await dbConnect()

    const quiz = (await Quiz.findById(id).select("title slug").lean()) as any
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    const attempts = (await QuizAttempt.find({ quizId: id, status: "submitted" })
      .sort({ score: -1, timeTaken: 1, submitTime: 1 })
      .lean()) as any[]

    const pdfDoc = await PDFDocument.create()
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

    const PAGE_W = 841.89 // A4 Landscape
    const PAGE_H = 595.28
    let page = pdfDoc.addPage([PAGE_W, PAGE_H])
    let y = PAGE_H - 45

    const drawHeader = () => {
      page.drawText(safeLatin(`NSS GBU - Quiz Leaderboard Report: ${quiz.title}`), {
        x: 36,
        y,
        size: 14,
        font: fontBold,
        color: rgb(0.1, 0.2, 0.45),
      })
      y -= 18
      page.drawText(
        `Generated: ${new Date().toLocaleString("en-IN")} | Total Submissions: ${attempts.length}`,
        { x: 36, y, size: 9, font: fontRegular, color: rgb(0.4, 0.45, 0.52) }
      )
      y -= 22

      // Table Header Bar
      page.drawRectangle({
        x: 36,
        y: y - 4,
        width: PAGE_W - 72,
        height: 20,
        color: rgb(0.94, 0.96, 0.99),
      })

      const cols = [
        { label: "RANK", x: 42 },
        { label: "TYPE", x: 80 },
        { label: "PARTICIPANT", x: 155 },
        { label: "COLLEGE", x: 315 },
        { label: "MOBILE", x: 475 },
        { label: "TIME", x: 565 },
        { label: "SCORE", x: 630 },
        { label: "ANTI-CHEAT", x: 710 },
      ]
      for (const c of cols) {
        page.drawText(c.label, {
          x: c.x,
          y: y + 2,
          size: 8,
          font: fontBold,
          color: rgb(0.25, 0.3, 0.4),
        })
      }
      y -= 22
    }

    drawHeader()

    attempts.forEach((a, idx) => {
      if (y < 45) {
        page = pdfDoc.addPage([PAGE_W, PAGE_H])
        y = PAGE_H - 45
        drawHeader()
      }

      const typeLabel =
        a.participantType === "nss_volunteer"
          ? `NSS${a.nssUnit ? ` (${a.nssUnit})` : ""}`
          : "External"

      page.drawText(`#${idx + 1}`, { x: 42, y, size: 9, font: fontBold })
      page.drawText(safeLatin(typeLabel).slice(0, 14), { x: 80, y, size: 8, font: fontRegular })
      page.drawText(safeLatin(a.name).slice(0, 28), { x: 155, y, size: 9, font: fontBold })
      page.drawText(safeLatin(a.college || "-").slice(0, 28), {
        x: 315,
        y,
        size: 8,
        font: fontRegular,
      })
      page.drawText(safeLatin(a.mobile || "-").slice(0, 14), {
        x: 475,
        y,
        size: 8,
        font: fontRegular,
      })
      page.drawText(formatDur(a.timeTaken || 0), { x: 565, y, size: 8, font: fontRegular })
      page.drawText(`${a.score ?? 0}/${a.totalPoints ?? 0} (${a.percentage ?? 0}%)`, {
        x: 630,
        y,
        size: 8,
        font: fontBold,
        color: rgb(0.1, 0.3, 0.7),
      })
      const losses = a.focusLosses || 0
      page.drawText(losses > 0 ? `${losses} losses` : "0", {
        x: 710,
        y,
        size: 8,
        font: fontRegular,
        color: losses > 2 ? rgb(0.8, 0.15, 0.15) : rgb(0.2, 0.2, 0.2),
      })

      y -= 18
    })

    const bytes = await pdfDoc.save()
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${quiz.slug || "quiz"}-leaderboard.pdf"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (err: any) {
    console.error("Quiz PDF export error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to export PDF" },
      { status: 500 }
    )
  }
}
