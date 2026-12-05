import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"
import Certificate from "@/models/Certificate"
import { requireAdminSession } from "@/lib/adminGuard"

export const dynamic = "force-dynamic"

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const { id } = await context.params
    await dbConnect()

    const quiz = (await Quiz.findById(id)
      .select("title slug status durationMins questions")
      .lean()) as any
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    const attempts = (await QuizAttempt.find({ quizId: id })
      .sort({ status: -1, score: -1, timeTaken: 1, submitTime: 1 })
      .lean()) as any[]

    const submitted = attempts.filter((a) => a.status === "submitted")
    const submissions = submitted.length
    const avgScore =
      submissions > 0
        ? Math.round(
            (submitted.reduce((acc, a) => acc + (a.score || 0), 0) / submissions) * 10
          ) / 10
        : 0
    const topScore =
      submissions > 0 ? Math.max(...submitted.map((a) => a.score || 0)) : 0
    const avgDurationSecs =
      submissions > 0
        ? Math.round(
            submitted.reduce((acc, a) => acc + (a.timeTaken || 0), 0) / submissions
          )
        : 0
    const flaggedCount = attempts.filter((a) => (a.focusLosses || 0) > 2).length

    // Detect duplicate emails, mobiles, or exact normalized names
    const emailCounts = new Map<string, number>()
    const mobileCounts = new Map<string, number>()
    for (const a of attempts) {
      const em = String(a.email || "").toLowerCase().trim()
      const mo = String(a.mobile || "").trim()
      if (em && !em.endsWith("@nss.local")) {
        emailCounts.set(em, (emailCounts.get(em) || 0) + 1)
      }
      if (mo && !mo.startsWith("M_")) {
        mobileCounts.set(mo, (mobileCounts.get(mo) || 0) + 1)
      }
    }

    const duplicateIds = new Set<string>()
    for (const a of attempts) {
      const em = String(a.email || "").toLowerCase().trim()
      const mo = String(a.mobile || "").trim()
      if ((emailCounts.get(em) || 0) > 1 || (mobileCounts.get(mo) || 0) > 1) {
        duplicateIds.add(String(a._id))
      }
    }

    const formatted = attempts.map((a) => ({
      _id: String(a._id),
      name: a.name,
      rollNo: a.rollNo || "-",
      college: a.college || "-",
      email: a.email,
      mobile: a.mobile,
      preferredLanguage: a.preferredLanguage || "en",
      participantType: a.participantType || "external",
      nssUnit: a.nssUnit || "",
      score: a.score ?? 0,
      totalPoints: a.totalPoints ?? 0,
      percentage: a.percentage ?? 0,
      timeTaken: a.timeTaken ?? 0,
      focusLosses: a.focusLosses ?? 0,
      status: a.status,
      startTime: a.startTime,
      submitTime: a.submitTime,
      isDuplicate: duplicateIds.has(String(a._id)),
    }))

    return NextResponse.json({
      success: true,
      quiz: {
        _id: String(quiz._id),
        title: quiz.title,
        slug: quiz.slug,
        status: quiz.status,
      },
      kpis: {
        submissions,
        avgScore,
        topScore,
        avgDurationSecs,
        flaggedCount,
        duplicateStudentsCount: duplicateIds.size,
      },
      attempts: formatted,
    })
  } catch (err: any) {
    console.error("Admin quiz attempts error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to load quiz attempts" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const { id } = await context.params
    const { searchParams } = new URL(request.url)
    const attemptId = searchParams.get("attemptId")

    if (!attemptId) {
      return NextResponse.json(
        { success: false, message: "attemptId is required" },
        { status: 400 }
      )
    }

    await dbConnect()
    const deleted = await QuizAttempt.findOneAndDelete({ _id: attemptId, quizId: id })
    if (!deleted) {
      return NextResponse.json({ success: false, message: "Attempt not found" }, { status: 404 })
    }

    await Certificate.deleteMany({ attemptId })
    return NextResponse.json({ success: true, message: "Attempt deleted" })
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to delete attempt" },
      { status: 500 }
    )
  }
}
