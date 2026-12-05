import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"
import { requireAdminSession } from "@/lib/adminGuard"
import { buildExcelCsv } from "@/lib/csvUtils"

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

    const quiz = (await Quiz.findById(id).select("title slug").lean()) as any
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    const attempts = (await QuizAttempt.find({ quizId: id })
      .sort({ status: -1, score: -1, timeTaken: 1, submitTime: 1 })
      .lean()) as any[]

    const headers = [
      "Rank",
      "Participant Type",
      "NSS Unit",
      "Name",
      "Roll No",
      "Mobile",
      "Email",
      "College",
      "Language",
      "Score",
      "Total Points",
      "Percentage (%)",
      "Time Taken (sec)",
      "Focus Losses",
      "Status",
      "Submitted At",
    ]

    let rank = 0
    const rows = attempts.map((a) => {
      if (a.status === "submitted") rank += 1
      return [
        a.status === "submitted" ? rank : "-",
        a.participantType === "nss_volunteer" ? "NSS Volunteer" : "Non-NSS / External",
        a.nssUnit || "-",
        a.name,
        a.rollNo || "-",
        a.mobile,
        a.email,
        a.college || "-",
        a.preferredLanguage === "hi" ? "Hindi" : "English",
        a.score ?? 0,
        a.totalPoints ?? 0,
        a.percentage ?? 0,
        a.timeTaken ?? "-",
        a.focusLosses ?? 0,
        a.status,
        a.submitTime ? new Date(a.submitTime).toLocaleString("en-IN") : "-",
      ]
    })

    const csv = buildExcelCsv(headers, rows)
    const fileName = `${quiz.slug || "quiz"}-results.csv`

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (err: any) {
    console.error("Quiz export error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to export quiz results" },
      { status: 500 }
    )
  }
}
