import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { attemptId, questionId, selectedOption } = body

    if (!attemptId || !questionId) {
      return NextResponse.json(
        { success: false, message: "attemptId and questionId are required" },
        { status: 400 }
      )
    }

    await dbConnect()
    const attempt = (await QuizAttempt.findById(attemptId).lean()) as any
    if (!attempt) {
      return NextResponse.json({ success: false, message: "Attempt not found" }, { status: 404 })
    }
    if (attempt.status !== "started") {
      return NextResponse.json(
        { success: false, message: "Quiz already submitted" },
        { status: 409 }
      )
    }

    const quiz = (await Quiz.findById(attempt.quizId).select("durationMins").lean()) as any
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    const deadlineMs =
      new Date(attempt.startTime).getTime() + (quiz.durationMins || 10) * 60 * 1000 + 15000
    if (Date.now() > deadlineMs) {
      return NextResponse.json(
        { success: false, message: "Time expired" },
        { status: 403 }
      )
    }

    if (!selectedOption) {
      await QuizAttempt.updateOne(
        { _id: attemptId },
        { $unset: { [`answers.${questionId}`]: "" } }
      )
    } else if (["a", "b", "c", "d"].includes(selectedOption)) {
      await QuizAttempt.updateOne(
        { _id: attemptId },
        { $set: { [`answers.${questionId}`]: selectedOption } }
      )
    } else {
      return NextResponse.json(
        { success: false, message: "Invalid option" },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error("Save answer error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to save answer" },
      { status: 500 }
    )
  }
}
