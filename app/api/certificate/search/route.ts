import { NextRequest, NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import Certificate from "@/models/Certificate"
import RateLimit from "@/models/RateLimit"
import { signCertificateToken } from "@/lib/hmacToken"

export const dynamic = "force-dynamic"

const MAX_REQUESTS_PER_HOUR = 10

function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for")
  if (fwd) return fwd.split(",")[0].trim()
  return request.headers.get("x-real-ip") || "unknown"
}

export async function POST(request: NextRequest) {
  try {
    await dbConnect()

    const ip = getClientIp(request)
    const now = new Date()
    const existingLimit = await RateLimit.findOne({
      ipAddress: ip,
      actionKey: "cert_search",
    })

    if (existingLimit && existingLimit.resetAt > now) {
      if (existingLimit.requestCount >= MAX_REQUESTS_PER_HOUR) {
        return NextResponse.json(
          {
            success: false,
            message: "Rate limit exceeded (max 10 searches per hour). Please try again later.",
          },
          { status: 429 }
        )
      }
      await RateLimit.updateOne(
        { _id: existingLimit._id },
        { $inc: { requestCount: 1 } }
      )
    } else {
      const resetAt = new Date(now.getTime() + 60 * 60 * 1000)
      await RateLimit.findOneAndUpdate(
        { ipAddress: ip, actionKey: "cert_search" },
        { $set: { requestCount: 1, resetAt } },
        { upsert: true }
      )
    }

    const body = await request.json()
    const query = String(body?.query || "").trim()
    const quizId = String(body?.quizId || "").trim()
    const sourceType = String(body?.sourceType || "all").trim()

    if (query.length < 2) {
      return NextResponse.json(
        { success: false, message: "Please enter at least 2 characters to search." },
        { status: 400 }
      )
    }

    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const filter: Record<string, any> = {
      $or: [
        { certificateNumber: { $regex: new RegExp(`^${escaped}$`, "i") } },
        { email: { $regex: new RegExp(`^${escaped}$`, "i") } },
        { studentName: { $regex: new RegExp(escaped, "i") } },
      ],
    }

    if (quizId && quizId !== "any") {
      filter.quizId = quizId
    }
    if (sourceType && sourceType !== "all") {
      filter.sourceType = sourceType
    }

    const results = await Certificate.find(filter)
      .select("certificateNumber sourceType studentName collegeName title issuedAt showScore score percentage")
      .sort({ issuedAt: -1 })
      .limit(25)
      .lean()

    const data = results.map((cert: any) => ({
      id: String(cert._id),
      certificateNumber: cert.certificateNumber,
      sourceType: cert.sourceType,
      studentName: cert.studentName,
      collegeName: cert.collegeName,
      title: cert.title,
      issuedAt: cert.issuedAt,
      downloadToken: signCertificateToken(String(cert._id), 24 * 60 * 60),
    }))

    return NextResponse.json({ success: true, data })
  } catch (err: any) {
    console.error("Certificate search error:", err)
    return NextResponse.json(
      { success: false, message: "Search failed. Please try again." },
      { status: 500 }
    )
  }
}
