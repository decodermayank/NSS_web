import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz, { DEFAULT_CERTIFICATE_LAYOUT } from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"
import Certificate from "@/models/Certificate"
import { requireAdminSession } from "@/lib/adminGuard"
import { checkCriteriaMet, generateSerialNumber } from "@/lib/certificateUtils"
import { signCertificateToken } from "@/lib/hmacToken"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    await dbConnect()
    const { searchParams } = new URL(request.url)
    const quizId = searchParams.get("quizId")
    const sourceType = searchParams.get("sourceType")

    const filter: Record<string, any> = {}
    if (quizId) filter.quizId = quizId
    if (sourceType && sourceType !== "all") filter.sourceType = sourceType

    const certs = await Certificate.find(filter)
      .sort({ issuedAt: -1 })
      .limit(200)
      .lean()

    const withTokens = certs.map((c: any) => ({
      ...c,
      downloadToken: signCertificateToken(String(c._id), 24 * 60 * 60),
    }))

    return NextResponse.json({ success: true, data: withTokens })
  } catch (err: any) {
    console.error("Error listing certificates:", err)
    return NextResponse.json(
      { success: false, message: "Failed to load certificates" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const body = await request.json()
    const { mode } = body

    await dbConnect()

    // Mode 1: Bulk issue for a Quiz's qualified submitted attempts
    if (mode === "quiz_bulk") {
      const { quizId, ignoreCriteria = false } = body
      if (!quizId) {
        return NextResponse.json({ success: false, message: "quizId is required" }, { status: 400 })
      }

      const quiz = await Quiz.findById(quizId).lean() as any
      if (!quiz) {
        return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
      }

      const attempts = await QuizAttempt.find({
        quizId,
        status: "submitted",
      }).lean() as any[]

      const existingCerts = await Certificate.find({ quizId })
        .select("attemptId")
        .lean() as any[]
      const existingAttemptIds = new Set(
        existingCerts.map((c) => String(c.attemptId)).filter(Boolean)
      )

      let seq = existingCerts.length
      let issuedCount = 0
      let alreadyIssuedCount = 0
      let notQualifiedCount = 0

      for (const att of attempts) {
        if (existingAttemptIds.has(String(att._id))) {
          alreadyIssuedCount += 1
          continue
        }

        const qualified =
          ignoreCriteria ||
          checkCriteriaMet(
            quiz.certCriteriaType || "percentage",
            quiz.certMinPercentage ?? 50,
            quiz.certMinScore ?? 0,
            att.score ?? 0,
            att.percentage ?? 0
          )

        if (!qualified) {
          notQualifiedCount += 1
          continue
        }

        seq += 1
        const certNumber = generateSerialNumber(
          quiz.certPrefix,
          quiz.title,
          "quiz",
          seq
        )

        await Certificate.create({
          certificateNumber: certNumber,
          sourceType: "quiz",
          quizId: quiz._id,
          attemptId: att._id,
          userId: att.userId || undefined,
          studentName: att.name,
          collegeName: att.college || "",
          email: att.email || "",
          title: quiz.certTitle || quiz.title,
          score: att.score,
          totalPoints: att.totalPoints,
          percentage: att.percentage,
          showScore: Boolean(quiz.certShowScore),
          templateUrl: quiz.certTemplateUrl || "",
          layoutSnapshot: quiz.certLayout || DEFAULT_CERTIFICATE_LAYOUT,
          issuedAt: new Date(),
        })
        issuedCount += 1
      }

      return NextResponse.json({
        success: true,
        issuedCount,
        alreadyIssuedCount,
        notQualifiedCount,
        message: `Issued ${issuedCount} new certificate(s) (${alreadyIssuedCount} already issued, ${notQualifiedCount} below criteria).`,
      })
    }

    // Mode 2: Manual single or batch issuance (Events / Volunteer Tenure / Custom)
    const {
      sourceType = "event",
      title,
      customPrefix = "",
      templateUrl = "",
      layoutSnapshot,
      recipients,
    } = body

    if (!title || !Array.isArray(recipients) || recipients.length === 0) {
      return NextResponse.json(
        { success: false, message: "title and at least one recipient are required" },
        { status: 400 }
      )
    }

    const existingCount = await Certificate.countDocuments({ sourceType, title })
    let seq = existingCount
    const created: any[] = []

    for (const r of recipients) {
      const studentName = String(r?.studentName || "").trim()
      if (!studentName) continue
      seq += 1
      const certNumber = generateSerialNumber(customPrefix, title, sourceType, seq)
      const doc = await Certificate.create({
        certificateNumber: certNumber,
        sourceType,
        studentName,
        collegeName: String(r?.collegeName || "").trim(),
        email: String(r?.email || "").trim().toLowerCase(),
        title: title.trim(),
        score: r?.score !== undefined ? Number(r.score) : undefined,
        percentage: r?.percentage !== undefined ? Number(r.percentage) : undefined,
        showScore: Boolean(r?.showScore),
        tenureMonths: r?.tenureMonths ? Number(r.tenureMonths) : undefined,
        templateUrl: templateUrl || "",
        layoutSnapshot: layoutSnapshot || DEFAULT_CERTIFICATE_LAYOUT,
        issuedAt: new Date(),
      })
      created.push(doc)
    }

    return NextResponse.json({
      success: true,
      issuedCount: created.length,
      data: created,
    })
  } catch (err: any) {
    console.error("Error generating certificates:", err)
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to generate certificates" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (!id) {
      return NextResponse.json({ success: false, message: "id is required" }, { status: 400 })
    }
    await dbConnect()
    const deleted = await Certificate.findByIdAndDelete(id)
    if (!deleted) {
      return NextResponse.json({ success: false, message: "Certificate not found" }, { status: 404 })
    }
    return NextResponse.json({ success: true, message: "Certificate revoked" })
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to revoke certificate" },
      { status: 500 }
    )
  }
}
