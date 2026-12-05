import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import { getPortalConfig } from "@/lib/portalConfig"
import VolunteerPoints from "@/models/VolunteerPoints"
import User from "@/models/User"
import NSSApplication from "@/models/NSSApplication"
import { computeLevelFromXp } from "@/lib/gamification"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    await dbConnect()

    const config = await getPortalConfig()
    if (!config.leaderboard.publicVisible && !session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Leaderboard is currently private to logged-in members." },
        { status: 403 },
      )
    }

    const mode = request.nextUrl.searchParams.get("mode") || "individual"
    const month = request.nextUrl.searchParams.get("month") || "all"

    const [pointsDocs, users, applications] = await Promise.all([
      VolunteerPoints.find().lean(),
      User.find({ status: "accepted" })
        .select("name role xp level badges school rollNo photo")
        .lean(),
      NSSApplication.find({ status: "approved" }).select("userId unitNo institutionalInfo").lean(),
    ])

    const userMap = new Map(users.map((u: any) => [u._id.toString(), u]))
    const unitMap = new Map(applications.map((a: any) => [a.userId?.toString(), a.unitNo || "Unassigned"]))

    const rows = pointsDocs
      .map((vp: any) => {
        const u = userMap.get(vp.volunteerId?.toString())
        if (!u) return null

        let score = vp.totalPoints || 0
        if (month !== "all") {
          score = (vp.pointsHistory || [])
            .filter((h: any) => h.monthKey === month)
            .reduce((acc: number, h: any) => acc + (h.points || 0), 0)
        }
        if (mode === "digital") {
          score = (vp.pointsHistory || [])
            .filter(
              (h: any) =>
                (h.category === "digital" || h.source === "social_post" || h.source === "digital_campaign") &&
                (month === "all" || h.monthKey === month),
            )
            .reduce((acc: number, h: any) => acc + (h.points || 0), 0)
        }

        const levelDef = computeLevelFromXp(u.xp || vp.totalPoints || 0)

        return {
          userId: u._id.toString(),
          name: u.name,
          role: u.role,
          school: u.school || "GBU",
          unitNo: unitMap.get(u._id.toString()) || "Campus",
          points: score,
          xp: u.xp || vp.totalPoints || 0,
          level: levelDef.level,
          levelName: levelDef.name,
          badgesCount: (u.badges || []).length,
        }
      })
      .filter((r: any) => r !== null && r.points > 0)
      .sort((a: any, b: any) => b.points - a.points)

    if (mode === "unit") {
      const byUnit = new Map<string, { name: string; points: number; members: number }>()
      for (const r of rows as any[]) {
        const key = `Unit ${r.unitNo}`
        const cur = byUnit.get(key) || { name: key, points: 0, members: 0 }
        cur.points += r.points
        cur.members += 1
        byUnit.set(key, cur)
      }
      const unitRankings = Array.from(byUnit.values()).sort((a, b) => b.points - a.points)
      return NextResponse.json({ success: true, mode, rankings: unitRankings })
    }

    if (mode === "school") {
      const bySchool = new Map<string, { name: string; points: number; members: number }>()
      for (const r of rows as any[]) {
        const key = r.school || "GBU"
        const cur = bySchool.get(key) || { name: key, points: 0, members: 0 }
        cur.points += r.points
        cur.members += 1
        bySchool.set(key, cur)
      }
      const schoolRankings = Array.from(bySchool.values()).sort((a, b) => b.points - a.points)
      return NextResponse.json({ success: true, mode, rankings: schoolRankings })
    }

    return NextResponse.json({
      success: true,
      mode,
      rankings: rows.slice(0, 50),
    })
  } catch (err: any) {
    console.error("GET /api/public/leaderboard error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load leaderboard" }, { status: 500 })
  }
}
