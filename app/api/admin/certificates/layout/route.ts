import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import { requireAdminSession } from "@/lib/adminGuard"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const body = await request.json()
    const { quizId, certTemplateUrl, certLayout } = body

    if (!quizId) {
      return NextResponse.json(
        { success: false, message: "quizId is required" },
        { status: 400 }
      )
    }

    await dbConnect()
    const updateData: Record<string, any> = {}
    if (typeof certTemplateUrl === "string") {
      updateData.certTemplateUrl = certTemplateUrl.trim()
    }
    if (certLayout && typeof certLayout === "object") {
      updateData.certLayout = certLayout
    }

    const updated = await Quiz.findByIdAndUpdate(
      quizId,
      { $set: updateData },
      { new: true }
    ).select("title certTemplateUrl certLayout")

    if (!updated) {
      return NextResponse.json(
        { success: false, message: "Quiz not found" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (err: any) {
    console.error("Error saving certificate layout:", err)
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to save layout" },
      { status: 500 }
    )
  }
}
