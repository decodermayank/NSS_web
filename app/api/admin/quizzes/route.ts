import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz, { DEFAULT_CERTIFICATE_LAYOUT } from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"
import Certificate from "@/models/Certificate"
import { requireAdminSession } from "@/lib/adminGuard"

export const dynamic = "force-dynamic"

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export async function GET() {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    await dbConnect()
    const quizzes = await Quiz.find().sort({ createdAt: -1 }).lean()

    const counts = await QuizAttempt.aggregate([
      {
        $group: {
          _id: "$quizId",
          totalAttempts: { $sum: 1 },
          submittedCount: {
            $sum: { $cond: [{ $eq: ["$status", "submitted"] }, 1, 0] },
          },
        },
      },
    ])

    const countMap = new Map(
      counts.map((c: any) => [String(c._id), c])
    )

    const enriched = quizzes.map((q: any) => {
      const stats = countMap.get(String(q._id))
      return {
        ...q,
        totalAttempts: stats?.totalAttempts || 0,
        submittedCount: stats?.submittedCount || 0,
      }
    })

    const totalCertificates = await Certificate.countDocuments()
    const totalAttempts = enriched.reduce((acc, q) => acc + (q.totalAttempts || 0), 0)
    const activeQuizzes = enriched.filter((q) => q.status === "active").length

    return NextResponse.json({
      success: true,
      data: enriched,
      stats: {
        totalQuizzes: enriched.length,
        activeQuizzes,
        totalAttempts,
        totalCertificates,
      },
    })
  } catch (err: any) {
    console.error("Error fetching quizzes:", err)
    return NextResponse.json(
      { success: false, message: "Failed to load quizzes" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const { error, session } = await requireAdminSession()
  if (error) return error

  try {
    const body = await request.json()
    const title = String(body?.title || "").trim()
    if (!title) {
      return NextResponse.json(
        { success: false, message: "Quiz title is required" },
        { status: 400 }
      )
    }

    await dbConnect()

    let slug = slugify(body?.slug || title)
    if (!slug) slug = `quiz-${Date.now()}`
    const existingSlug = await Quiz.findOne({ slug }).select("_id").lean()
    if (existingSlug) {
      slug = `${slug}-${Math.floor(1000 + Math.random() * 9000)}`
    }

    const now = new Date()
    const startTime = body?.startTime ? new Date(body.startTime) : now
    const endTime = body?.endTime
      ? new Date(body.endTime)
      : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

    const quiz = await Quiz.create({
      title,
      slug,
      description: String(body?.description || "").trim(),
      durationMins: Math.max(1, Number(body?.durationMins || 10)),
      startTime,
      endTime,
      status: ["draft", "active", "completed"].includes(body?.status)
        ? body.status
        : "draft",
      regFields: Array.isArray(body?.regFields)
        ? body.regFields
        : ["name", "rollNo", "mobile", "email", "college", "preferredLanguage"],
      confirmationMsg: String(body?.confirmationMsg || ""),
      lbSettings: Array.isArray(body?.lbSettings)
        ? body.lbSettings
        : ["rank", "name", "college", "time", "score", "questions", "participants"],
      shuffleQuestions: body?.shuffleQuestions !== false,
      shuffleOptions: body?.shuffleOptions !== false,
      preventDuplicateEmail: body?.preventDuplicateEmail !== false,
      preventDuplicateMobile: body?.preventDuplicateMobile !== false,
      bannerUrl: String(body?.bannerUrl || ""),
      questions: Array.isArray(body?.questions) ? body.questions : [],
      certMode: body?.certMode || "instant",
      certCriteriaType: body?.certCriteriaType || "percentage",
      certMinPercentage: Number(body?.certMinPercentage ?? 50),
      certMinScore: Number(body?.certMinScore ?? 0),
      certTitle: String(body?.certTitle || "Certificate of Participation"),
      certPrefix: String(body?.certPrefix || ""),
      certShowScore: Boolean(body?.certShowScore),
      certTemplateUrl: String(body?.certTemplateUrl || ""),
      certLayout: body?.certLayout || DEFAULT_CERTIFICATE_LAYOUT,
      createdBy: session.user.id,
    })

    return NextResponse.json({ success: true, data: quiz }, { status: 201 })
  } catch (err: any) {
    console.error("Error creating quiz:", err)
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to create quiz" },
      { status: 500 }
    )
  }
}
