import { NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    await dbConnect()
    const quizzes = await Quiz.find({ status: { $in: ["active", "completed"] } })
      .select("title slug description durationMins startTime endTime status questions")
      .sort({ status: 1, startTime: -1 })
      .lean()

    const counts = await QuizAttempt.aggregate([
      { $match: { status: "submitted" } },
      { $group: { _id: "$quizId", submittedCount: { $sum: 1 } } },
    ])
    const countMap = new Map(counts.map((c: any) => [String(c._id), c.submittedCount]))

    const data = quizzes.map((q: any) => ({
      id: String(q._id),
      title: q.title,
      slug: q.slug,
      description: q.description || "",
      durationMins: q.durationMins,
      startTime: q.startTime,
      endTime: q.endTime,
      status: q.status,
      questionCount: Array.isArray(q.questions) ? q.questions.length : 0,
      submittedCount: countMap.get(String(q._id)) || 0,
    }))

    return NextResponse.json({ success: true, data })
  } catch (err: any) {
    console.error("Public quizzes list error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to load quizzes" },
      { status: 500 }
    )
  }
}
