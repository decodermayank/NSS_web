import { NextResponse } from "next/server"
import dbConnect from "@/lib/mongodb"
import MonthlyAward from "@/models/MonthlyAward"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    await dbConnect()
    const awards = await MonthlyAward.find({ status: "published" })
      .sort({ monthKey: -1, category: 1 })
      .lean()

    return NextResponse.json({ success: true, awards })
  } catch (err: any) {
    console.error("GET /api/public/spotlight error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load spotlight" }, { status: 500 })
  }
}
