import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import dbConnect from "@/lib/mongodb"
import Certificate from "@/models/Certificate"
import { signCertificateToken } from "@/lib/hmacToken"
import { buildLinkedInCertUrl } from "@/lib/certificateUtils"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const rawId = (searchParams.get("id") || "").trim()

    if (!rawId) {
      return NextResponse.json(
        { verified: false, message: "Certificate ID is required." },
        { status: 400 }
      )
    }

    await dbConnect()
    const isObjectId = mongoose.Types.ObjectId.isValid(rawId)
    const escaped = rawId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

    const cert = (await Certificate.findOne(
      isObjectId
        ? { $or: [{ _id: rawId }, { certificateNumber: { $regex: new RegExp(`^${escaped}$`, "i") } }] }
        : { certificateNumber: { $regex: new RegExp(`^${escaped}$`, "i") } }
    ).lean()) as any

    if (!cert) {
      return NextResponse.json(
        { verified: false, message: "No matching certificate found." },
        { status: 404 }
      )
    }

    const origin =
      process.env.NEXTAUTH_URL ||
      request.nextUrl.origin ||
      "https://nss-gbu.vercel.app"
    const verifyUrl = `${origin.replace(/\/$/, "")}/verify-certificate?id=${encodeURIComponent(
      cert.certificateNumber
    )}`

    const downloadToken = signCertificateToken(String(cert._id), 24 * 60 * 60)
    const linkedInUrl = buildLinkedInCertUrl({
      title: cert.title,
      issuedAt: cert.issuedAt,
      certNumber: cert.certificateNumber,
      verifyUrl,
    })

    return NextResponse.json({
      verified: true,
      data: {
        id: String(cert._id),
        certificateNumber: cert.certificateNumber,
        sourceType: cert.sourceType,
        studentName: cert.studentName,
        collegeName: cert.collegeName,
        title: cert.title,
        issuedAt: cert.issuedAt,
        showScore: cert.showScore,
        score: cert.showScore ? cert.score : undefined,
        totalPoints: cert.showScore ? cert.totalPoints : undefined,
        percentage: cert.showScore ? cert.percentage : undefined,
        downloadToken,
        verifyUrl,
        linkedInUrl,
      },
    })
  } catch (err: any) {
    console.error("Certificate verification error:", err)
    return NextResponse.json(
      { verified: false, message: "Verification failed." },
      { status: 500 }
    )
  }
}
