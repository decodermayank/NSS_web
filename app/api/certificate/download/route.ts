import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Certificate from "@/models/Certificate"
import Quiz from "@/models/Quiz"
import { verifyCertificateToken } from "@/lib/hmacToken"
import { generateCertificatePDF } from "@/lib/certificateGenerator"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get("token") || ""
    const isInline = searchParams.get("inline") === "1" || searchParams.get("view") === "1"

    const check = verifyCertificateToken(token)
    if (!check.valid) {
      return NextResponse.json(
        { success: false, message: check.reason },
        { status: 403 }
      )
    }

    await dbConnect()
    const cert = await Certificate.findById(check.certId).lean() as any
    if (!cert) {
      return NextResponse.json(
        { success: false, message: "Certificate not found" },
        { status: 404 }
      )
    }

    // Pull latest template/layout from Quiz if linked so admin layout edits apply immediately
    let templateUrl = cert.templateUrl || ""
    let layout = cert.layoutSnapshot
    if (cert.quizId) {
      const quiz = await Quiz.findById(cert.quizId)
        .select("certTemplateUrl certLayout certShowScore")
        .lean() as any
      if (quiz) {
        if (quiz.certTemplateUrl) templateUrl = quiz.certTemplateUrl
        if (quiz.certLayout) layout = quiz.certLayout
      }
    }

    const origin =
      process.env.NEXTAUTH_URL ||
      request.nextUrl.origin ||
      "https://nss-gbu.vercel.app"
    const verifyUrl = `${origin.replace(/\/$/, "")}/verify-certificate?id=${encodeURIComponent(
      cert.certificateNumber
    )}`

    const pdfBytes = await generateCertificatePDF({
      certificateNumber: cert.certificateNumber,
      studentName: cert.studentName,
      collegeName: cert.collegeName,
      title: cert.title,
      score: cert.score,
      totalPoints: cert.totalPoints,
      percentage: cert.percentage,
      showScore: cert.showScore,
      issuedAt: cert.issuedAt,
      templateUrl,
      layout,
      verifyUrl,
    })

    if (!isInline) {
      await Certificate.updateOne(
        { _id: cert._id },
        { $inc: { downloadCount: 1 } }
      )
    }

    const safeFileName = `${cert.certificateNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isInline ? "inline" : "attachment"}; filename="${safeFileName}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (err: any) {
    console.error("Certificate PDF download error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to render certificate PDF" },
      { status: 500 }
    )
  }
}
