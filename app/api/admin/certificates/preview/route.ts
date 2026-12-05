import { NextRequest, NextResponse } from "next/server"
import { requireAdminSession } from "@/lib/adminGuard"
import { generateCertificatePDF } from "@/lib/certificateGenerator"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const { error } = await requireAdminSession()
  if (error) return error

  try {
    const body = await request.json()
    const origin =
      process.env.NEXTAUTH_URL ||
      request.nextUrl.origin ||
      "https://nss-gbu.vercel.app"

    const pdfBytes = await generateCertificatePDF({
      certificateNumber: "NSS-QZ-2026-0001",
      studentName: String(body?.sampleName || "Aarav Sharma"),
      collegeName: String(body?.sampleCollege || "Gautam Buddha University"),
      title: String(body?.sampleTitle || "Certificate of Participation"),
      score: 9,
      totalPoints: 10,
      percentage: 90,
      showScore: Boolean(body?.showScore ?? true),
      issuedAt: new Date(),
      templateUrl: String(body?.certTemplateUrl || ""),
      layout: body?.certLayout,
      verifyUrl: `${origin.replace(/\/$/, "")}/verify-certificate?id=NSS-QZ-2026-0001`,
    })

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="certificate-preview.pdf"',
        "Cache-Control": "no-store",
      },
    })
  } catch (err: any) {
    console.error("Certificate preview error:", err)
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to generate preview" },
      { status: 500 }
    )
  }
}
