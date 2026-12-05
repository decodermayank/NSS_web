import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import mongoose from "mongoose"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import Certificate from "@/models/Certificate"
import MonthlyAward from "@/models/MonthlyAward"
import { signCertificateToken } from "@/lib/hmacToken"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    await dbConnect()
    const userObjId = new mongoose.Types.ObjectId(session.user.id)
    const userEmail = String(session.user.email || "").trim().toLowerCase()

    const certQuery: Record<string, unknown> = userEmail
      ? { $or: [{ userId: userObjId }, { email: userEmail }] }
      : { userId: userObjId }

    const [certs, awards] = await Promise.all([
      Certificate.find(certQuery).sort({ issuedAt: -1 }).lean(),
      MonthlyAward.find({ winnerId: userObjId, status: "published" }).sort({ monthKey: -1 }).lean(),
    ])

    const items = [
      ...certs.map((c: any) => ({
        id: c._id.toString(),
        certificateNumber: c.certificateNumber,
        sourceType: c.sourceType || "event",
        title: c.title,
        issuedAt: c.issuedAt,
        downloadUrl: `/api/certificate/download?token=${encodeURIComponent(
          signCertificateToken(c._id.toString(), 24 * 60 * 60),
        )}`,
      })),
      ...awards.map((a: any) => ({
        id: a._id.toString(),
        certificateNumber: `SPOTLIGHT-${a.monthKey}`,
        sourceType: "spotlight",
        title: `${String(a.category || "Monthly Spotlight").replace(/_/g, " ")} (${a.monthKey})`,
        issuedAt: a.publishedAt || a.updatedAt,
        downloadUrl: `/api/public/spotlight/${a._id.toString()}/certificate`,
      })),
    ]

    return NextResponse.json({ success: true, certificates: items })
  } catch (err: any) {
    console.error("GET /api/volunteer/certificates error:", err)
    return NextResponse.json(
      { success: false, message: err.message || "Failed to load certificates" },
      { status: 500 },
    )
  }
}
