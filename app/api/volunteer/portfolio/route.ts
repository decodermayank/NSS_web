import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import mongoose from "mongoose"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import User from "@/models/User"
import VolunteerPoints from "@/models/VolunteerPoints"
import TaskSubmission from "@/models/TaskSubmission"
import EventRegistration from "@/models/EventRegistration"
import NSSApplication from "@/models/NSSApplication"
import { BADGE_DEFINITIONS, getNextLevelProgress } from "@/lib/gamification"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    await dbConnect()
    const userObjId = new mongoose.Types.ObjectId(session.user.id)

    const [user, vp, approvedTasks, attendedEvents, app] = await Promise.all([
      User.findById(userObjId).select("name email role school rollNo semester xp level badges").lean(),
      VolunteerPoints.findOne({ volunteerId: userObjId }).lean(),
      TaskSubmission.find({ volunteerId: userObjId, reviewStatus: "approved" })
        .populate("taskId", "title phase")
        .populate("eventId", "title eventDate")
        .sort({ reviewedAt: -1 })
        .lean(),
      EventRegistration.find({ volunteerId: userObjId, attended: true })
        .populate("eventId", "title eventDate nssHours")
        .sort({ attendedAt: -1 })
        .lean(),
      NSSApplication.findOne({ userId: userObjId }).select("unitNo").lean(),
    ])

    const xp = (user as any)?.xp || (vp as any)?.totalPoints || 0
    const levelProgress = getNextLevelProgress(xp)

    // Aggregate monthly trend for recharts
    const trendMap = new Map<string, { month: string; points: number }>()
    for (const h of ((vp as any)?.pointsHistory || [])) {
      const m = h.monthKey || new Date(h.earnedAt).toISOString().slice(0, 7)
      const cur = trendMap.get(m) || { month: m, points: 0 }
      cur.points += h.points || 0
      trendMap.set(m, cur)
    }
    const monthlyTrend = Array.from(trendMap.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-6)

    const unlockedBadges = ((user as any)?.badges || []).map(
      (id: string) => BADGE_DEFINITIONS[id] || { id, name: id, description: "", icon: "Award" },
    )

    return NextResponse.json({
      success: true,
      profile: {
        name: (user as any)?.name,
        email: (user as any)?.email,
        role: (user as any)?.role,
        school: (user as any)?.school || "GBU",
        rollNo: (user as any)?.rollNo || "",
        unitNo: (app as any)?.unitNo || "N/A",
        xp,
        totalPoints: (vp as any)?.totalPoints || 0,
        levelProgress,
      },
      badges: unlockedBadges,
      approvedTasks,
      attendedEvents,
      monthlyTrend,
    })
  } catch (err: any) {
    console.error("GET /api/volunteer/portfolio error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load portfolio" }, { status: 500 })
  }
}
