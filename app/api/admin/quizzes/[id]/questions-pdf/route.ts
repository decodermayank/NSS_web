import { NextRequest, NextResponse } from "next/server"
import { PDFDocument, StandardFonts, rgb } from "pdf-lib"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import { requireAdminSession } from "@/lib/adminGuard"

export const dynamic = "force-dynamic"

function safeLatin(text: string): string {
  return String(text || "").replace(/[^\u0020-\u00FF]/g, "")
}

function wrapText(text: string, maxChars: number): string[] {
  const words = safeLatin(text).split(/\s+/)
  const lines: string[] = []
  let line = ""
  for (const w of words) {
    if ((line + " " + w).trim().length > maxChars) {
      if (line) lines.push(line)
      line = w
    } else {
      line = (line + " " + w).trim()
    }
  }
  if (line) lines.push(line)
  return lines.length > 0 ? lines : [""]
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

    const quiz = (await Quiz.findById(id).lean()) as any
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    const pdfDoc = await PDFDocument.create()
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

    const PAGE_W = 595.28 // A4 Portrait
    const PAGE_H = 841.89
    let page = pdfDoc.addPage([PAGE_W, PAGE_H])
    let y = PAGE_H - 48

    const ensureSpace = (needed: number) => {
      if (y - needed < 48) {
        page = pdfDoc.addPage([PAGE_W, PAGE_H])
        y = PAGE_H - 48
      }
    }

    page.drawText(safeLatin(`NSS GBU - Question Paper: ${quiz.title}`), {
      x: 40,
      y,
      size: 14,
      font: fontBold,
      color: rgb(0.1, 0.2, 0.45),
    })
    y -= 18
    page.drawText(
      `Duration: ${quiz.durationMins} mins | Questions: ${(quiz.questions || []).length} | Status: ${quiz.status}`,
      { x: 40, y, size: 9, font: fontRegular, color: rgb(0.4, 0.45, 0.52) }
    )
    y -= 24

    ;(quiz.questions || []).forEach((q: any, idx: number) => {
      const qLines = wrapText(`Q${idx + 1}. ${q.questionText} (${q.points || 1} pt)`, 85)
      ensureSpace(qLines.length * 14 + 70)

      for (const l of qLines) {
        page.drawText(l, { x: 40, y, size: 10, font: fontBold, color: rgb(0.1, 0.12, 0.16) })
        y -= 14
      }

      const opts = [
        { k: "a", t: q.optionA },
        { k: "b", t: q.optionB },
        { k: "c", t: q.optionC },
        { k: "d", t: q.optionD },
      ]
      for (const o of opts) {
        const isCorrect = String(q.correctOption).toLowerCase() === o.k
        page.drawText(
          safeLatin(`   (${o.k.toUpperCase()}) ${o.t}${isCorrect ? "  [CORRECT]" : ""}`).slice(0, 95),
          {
            x: 48,
            y,
            size: 9,
            font: isCorrect ? fontBold : fontRegular,
            color: isCorrect ? rgb(0.05, 0.5, 0.25) : rgb(0.25, 0.3, 0.38),
          }
        )
        y -= 13
      }
      y -= 10
    })

    const bytes = await pdfDoc.save()
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${quiz.slug || "quiz"}-questions.pdf"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (err: any) {
    console.error("Questions PDF error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to generate questions PDF" },
      { status: 500 }
    )
  }
}
