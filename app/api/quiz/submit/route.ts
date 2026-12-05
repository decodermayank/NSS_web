import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz, { DEFAULT_CERTIFICATE_LAYOUT } from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"
import Certificate from "@/models/Certificate"
import {
  buildLinkedInCertUrl,
  checkCriteriaMet,
  evaluateQuizCertState,
  generateSerialNumber,
} from "@/lib/certificateUtils"
import { signCertificateToken } from "@/lib/hmacToken"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { attemptId, focusLosses = 0, answers: finalAnswers } = body

    if (!attemptId) {
      return NextResponse.json(
        { success: false, message: "attemptId is required" },
        { status: 400 }
      )
    }

    await dbConnect()
    const attempt = (await QuizAttempt.findById(attemptId)) as any
    if (!attempt) {
      return NextResponse.json({ success: false, message: "Attempt not found" }, { status: 404 })
    }

    const quiz = (await Quiz.findById(attempt.quizId).lean()) as any
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    // Idempotent return if already submitted
    if (attempt.status !== "submitted") {
      if (finalAnswers && typeof finalAnswers === "object") {
        for (const [qId, opt] of Object.entries(finalAnswers)) {
          if (["a", "b", "c", "d"].includes(String(opt))) {
            attempt.answers.set(qId, opt as any)
          }
        }
      }

      let score = 0
      let totalPoints = 0
      for (const q of quiz.questions || []) {
        const pts = Number(q.points || 1)
        totalPoints += pts
        const selected = attempt.answers.get(String(q._id))
        if (
          selected &&
          String(selected).toLowerCase() === String(q.correctOption).toLowerCase()
        ) {
          score += pts
        }
      }

      const percentage =
        totalPoints > 0 ? Math.round((score / totalPoints) * 1000) / 10 : 0
      const now = new Date()
      const maxSeconds = (quiz.durationMins || 10) * 60
      const elapsed = Math.floor(
        (now.getTime() - new Date(attempt.startTime).getTime()) / 1000
      )
      const timeTaken = Math.max(0, Math.min(maxSeconds, elapsed))

      attempt.score = score
      attempt.totalPoints = totalPoints
      attempt.percentage = percentage
      attempt.submitTime = now
      attempt.timeTaken = timeTaken
      attempt.focusLosses = Math.max(0, Number(focusLosses) || 0)
      attempt.status = "submitted"
      await attempt.save()

      // Instant certificate issuance if configured and qualified
      if (quiz.certMode === "instant") {
        const qualified = checkCriteriaMet(
          quiz.certCriteriaType || "percentage",
          quiz.certMinPercentage ?? 50,
          quiz.certMinScore ?? 0,
          score,
          percentage
        )

        if (qualified) {
          const existingCert = await Certificate.findOne({ attemptId: attempt._id }).lean()
          if (!existingCert) {
            const count = await Certificate.countDocuments({ quizId: quiz._id })
            const certNumber = generateSerialNumber(
              quiz.certPrefix,
              quiz.title,
              "quiz",
              count + 1
            )
            await Certificate.create({
              certificateNumber: certNumber,
              sourceType: "quiz",
              quizId: quiz._id,
              attemptId: attempt._id,
              userId: attempt.userId || undefined,
              studentName: attempt.name,
              collegeName: attempt.college || "",
              email: attempt.email || "",
              title: quiz.certTitle || quiz.title,
              score,
              totalPoints,
              percentage,
              showScore: Boolean(quiz.certShowScore),
              templateUrl: quiz.certTemplateUrl || "",
              layoutSnapshot: quiz.certLayout || DEFAULT_CERTIFICATE_LAYOUT,
              issuedAt: new Date(),
            })
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      attemptId: String(attempt._id),
      score: attempt.score,
      totalPoints: attempt.totalPoints,
      percentage: attempt.percentage,
      timeTaken: attempt.timeTaken,
    })
  } catch (err: any) {
    console.error("Quiz submit error:", err)
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to submit quiz" },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const attemptId = (searchParams.get("attemptId") || "").trim()
    if (!attemptId) {
      return NextResponse.json({ success: false, message: "attemptId is required" }, { status: 400 })
    }

    await dbConnect()
    const attempt = (await QuizAttempt.findById(attemptId).lean()) as any
    if (!attempt) {
      return NextResponse.json({ success: false, message: "Attempt not found" }, { status: 404 })
    }

    const quiz = (await Quiz.findById(attempt.quizId).lean()) as any
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    const cert = (await Certificate.findOne({ attemptId: attempt._id }).lean()) as any
    const certState = evaluateQuizCertState({
      certMode: quiz.certMode || "instant",
      certCriteriaType: quiz.certCriteriaType || "percentage",
      certMinPercentage: quiz.certMinPercentage ?? 50,
      certMinScore: quiz.certMinScore ?? 0,
      quizStatus: quiz.status,
      quizEndTime: quiz.endTime,
      score: attempt.score,
      percentage: attempt.percentage,
      hasCertificateRecord: Boolean(cert),
    })

    let certificateInfo: any = null
    if (cert) {
      const origin =
        process.env.NEXTAUTH_URL ||
        request.nextUrl.origin ||
        "https://nss-gbu.vercel.app"
      const verifyUrl = `${origin.replace(/\/$/, "")}/verify-certificate?id=${encodeURIComponent(
        cert.certificateNumber
      )}`
      certificateInfo = {
        certificateNumber: cert.certificateNumber,
        downloadToken: signCertificateToken(String(cert._id), 7 * 24 * 60 * 60),
        verifyUrl,
        linkedInUrl: buildLinkedInCertUrl({
          title: cert.title,
          issuedAt: cert.issuedAt,
          certNumber: cert.certificateNumber,
          verifyUrl,
        }),
      }
    }

    return NextResponse.json({
      success: true,
      result: {
        name: attempt.name,
        college: attempt.college,
        score: attempt.score,
        totalPoints: attempt.totalPoints,
        percentage: attempt.percentage,
        timeTaken: attempt.timeTaken,
        submitTime: attempt.submitTime,
        quizTitle: quiz.title,
        quizSlug: quiz.slug,
        confirmationMsg: quiz.confirmationMsg || "",
        certState,
        certificate: certificateInfo,
      },
    })
  } catch (err: any) {
    console.error("Quiz result GET error:", err)
    return NextResponse.json({ success: false, message: "Failed to load result" }, { status: 500 })
  }
}
