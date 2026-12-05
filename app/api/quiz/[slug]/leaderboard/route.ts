import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"

export const dynamic = "force-dynamic"

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params
    await dbConnect()

    const quiz = (await Quiz.findOne({ slug: slug.toLowerCase() })
      .select("title slug status lbSettings questions")
      .lean()) as any

    if (!quiz || quiz.status === "draft") {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    const attempts = await QuizAttempt.find({
      quizId: quiz._id,
      status: "submitted",
    })
      .select("name college participantType nssUnit score totalPoints percentage timeTaken submitTime")
      .sort({ score: -1, timeTaken: 1, submitTime: 1 })
      .limit(100)
      .lean()

    const standings = attempts.map((a: any, idx: number) => ({
      rank: idx + 1,
      name: a.name,
      college: a.college,
      participantType: a.participantType || "external",
      nssUnit: a.nssUnit || "",
      score: a.score,
      totalPoints: a.totalPoints,
      percentage: a.percentage,
      timeTaken: a.timeTaken,
    }))

    return NextResponse.json({
      success: true,
      quizTitle: quiz.title,
      lbSettings: quiz.lbSettings || ["rank", "name", "college", "time", "score"],
      totalQuestions: quiz.questions?.length || 0,
      totalParticipants: standings.length,
      standings,
    })
  } catch (err: any) {
    console.error("Leaderboard error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to load leaderboard" },
      { status: 500 }
    )
  }
}
