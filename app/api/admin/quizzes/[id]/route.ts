import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"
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
    const quiz = await Quiz.findById(id).lean()
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }
    return NextResponse.json({ success: true, data: quiz })
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to load quiz" },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const { id } = await context.params
    const body = await request.json()
    await dbConnect()

    const allowedFields = [
      "title",
      "description",
      "durationMins",
      "startTime",
      "endTime",
      "status",
      "regFields",
      "confirmationMsg",
      "lbSettings",
      "shuffleQuestions",
      "shuffleOptions",
      "preventDuplicateEmail",
      "preventDuplicateMobile",
      "bannerUrl",
      "questions",
      "certMode",
      "certCriteriaType",
      "certMinPercentage",
      "certMinScore",
      "certTitle",
      "certPrefix",
      "certShowScore",
    ]

    const update: Record<string, any> = {}
    for (const key of allowedFields) {
      if (body[key] !== undefined) {
        update[key] = body[key]
      }
    }

    const updated = await Quiz.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true }
    )

    if (!updated) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (err: any) {
    console.error("Error updating quiz:", err)
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to update quiz" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const { id } = await context.params
    await dbConnect()

    const deleted = await Quiz.findByIdAndDelete(id)
    if (!deleted) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    await QuizAttempt.deleteMany({ quizId: id })
    return NextResponse.json({ success: true, message: "Quiz deleted" })
  } catch (err: any) {
    console.error("Error deleting quiz:", err)
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to delete quiz" },
      { status: 500 }
    )
  }
}
