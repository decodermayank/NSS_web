import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import dbConnect from "@/lib/mongodb"
import { requireAdminSession } from "@/lib/adminGuard"
import { getPortalConfig } from "@/lib/portalConfig"
import { getMonthKey } from "@/lib/credits"
import MonthlyAward, { type AwardCategory } from "@/models/MonthlyAward"
import User from "@/models/User"
import VolunteerPoints from "@/models/VolunteerPoints"
import TaskSubmission from "@/models/TaskSubmission"
import EventRegistration from "@/models/EventRegistration"
import NSSApplication from "@/models/NSSApplication"
import AuditLog from "@/models/AuditLog"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    const monthKey = request.nextUrl.searchParams.get("monthKey") || getMonthKey()
    await dbConnect()

    const awards = await MonthlyAward.find({ monthKey }).sort({ category: 1 }).lean()
    return NextResponse.json({ success: true, monthKey, awards })
  } catch (err: any) {
    console.error("GET /api/admin/awards error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load awards" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { error, session } = await requireAdminSession()
    if (error) return error

    const body = await request.json()
    const { action, monthKey: rawMonth, awardId, citation } = body
    const monthKey = rawMonth || getMonthKey()

    await dbConnect()

    if (action === "publish") {
      if (!awardId) {
        return NextResponse.json({ success: false, message: "awardId is required" }, { status: 400 })
      }
      const award = await MonthlyAward.findByIdAndUpdate(
        awardId,
        {
          status: "published",
          citation: citation || "Recognized for outstanding NSS service and leadership.",
          approvedBy: new mongoose.Types.ObjectId(session.user.id),
          publishedAt: new Date(),
        },
        { new: true },
      )
      if (!award) {
        return NextResponse.json({ success: false, message: "Award not found" }, { status: 404 })
      }

      await AuditLog.create({
        actorId: new mongoose.Types.ObjectId(session.user.id),
        actorRole: session.user.role,
        action: "MONTHLY_AWARD_PUBLISHED",
        targetType: "MonthlyAward",
        targetId: award._id.toString(),
        details: `Published ${award.category} (${award.monthKey}) for ${award.winnerName}`,
      })

      return NextResponse.json({ success: true, award })
    }

    if (action === "generate") {
      const config = await getPortalConfig()
      const w = config.monthlyAwardWeights

      const [yearStr, monthStr] = monthKey.split("-")
      const start = new Date(Number(yearStr), Number(monthStr) - 1, 1)
      const end = new Date(Number(yearStr), Number(monthStr), 1)

      const [volunteers, pointsDocs, submissions, registrations, apps] = await Promise.all([
        User.find({ role: { $in: ["volunteer", "user"] }, status: "accepted" })
          .select("name school xp level")
          .lean(),
        VolunteerPoints.find().lean(),
        TaskSubmission.find({
          reviewStatus: "approved",
          reviewedAt: { $gte: start, $lt: end },
        })
          .populate("taskId", "phase")
          .lean(),
        EventRegistration.find({
          attended: true,
          attendedAt: { $gte: start, $lt: end },
        }).lean(),
        NSSApplication.find({ status: "approved" }).select("userId unitNo").lean(),
      ])

      const unitMap = new Map(apps.map((a: any) => [a.userId?.toString(), a.unitNo || "1"]))
      const vpMap = new Map(pointsDocs.map((p: any) => [p.volunteerId?.toString(), p]))

      const scored = volunteers.map((v: any) => {
        const vid = v._id.toString()
        const mySubs = submissions.filter((s: any) => s.volunteerId?.toString() === vid)
        const myRegs = registrations.filter((r: any) => r.volunteerId?.toString() === vid)
        const vp: any = vpMap.get(vid)

        const avgRubric =
          mySubs.length > 0
            ? mySubs.reduce((acc: number, s: any) => acc + (s.finalScore || 80), 0) / mySubs.length
            : 0
        const onTimeRatio =
          mySubs.length > 0
            ? mySubs.filter((s: any) => !s.isLate || s.extensionApproved).length / mySubs.length
            : 0

        const taskQuality = Math.round((avgRubric / 100) * w.taskQuality)
        const timeliness = Math.round(onTimeRatio * w.timeliness)
        const events = Math.min(w.events, myRegs.length * 5)
        const crewCount = myRegs.filter((r: any) => r.volunteerDutyRole === "organizing_crew").length
        const leadership = Math.min(w.leadership, crewCount * 7)

        const digitalPts = (vp?.pointsHistory || [])
          .filter((h: any) => h.monthKey === monthKey && (h.category === "digital" || h.source === "social_post"))
          .reduce((acc: number, h: any) => acc + (h.points || 0), 0)
        const social = Math.min(w.social, Math.round((digitalPts / 50) * w.social))
        const initiative = Math.min(w.initiative, mySubs.length * 3 + myRegs.length * 2)

        const totalScore = taskQuality + timeliness + events + leadership + social + initiative

        return {
          user: v,
          unitNo: unitMap.get(vid) || "1",
          mySubs,
          digitalPts,
          scoreBreakdown: {
            taskQuality,
            timeliness,
            events,
            leadership,
            social,
            initiative,
            totalScore,
          },
        }
      })

      scored.sort((a, b) => b.scoreBreakdown.totalScore - a.scoreBreakdown.totalScore)

      const pickTop = (filterFn: (item: any) => boolean) => scored.find(filterFn) || scored[0]

      const nominationsToSave: Array<{ category: AwardCategory; item: any }> = []
      if (scored.length > 0) {
        nominationsToSave.push(
          { category: "volunteer_of_month", item: scored[0] },
          {
            category: "best_pre_event",
            item: pickTop((x) => x.mySubs.some((s: any) => s.taskId?.phase === "pre_event")),
          },
          {
            category: "best_execution",
            item: pickTop((x) => x.mySubs.some((s: any) => s.taskId?.phase === "during_event")),
          },
          {
            category: "best_post_event",
            item: pickTop((x) => x.mySubs.some((s: any) => s.taskId?.phase === "post_event")),
          },
          {
            category: "digital_ambassador",
            item: [...scored].sort((a, b) => b.digitalPts - a.digitalPts)[0],
          },
          {
            category: "rising_star",
            item: pickTop((x) => (x.user.level || 1) <= 2) || scored[0],
          },
        )
      }

      const savedAwards = []
      for (const nom of nominationsToSave) {
        if (!nom.item) continue
        const doc = await MonthlyAward.findOneAndUpdate(
          { monthKey, category: nom.category },
          {
            $setOnInsert: {
              monthKey,
              category: nom.category,
              status: "nominated",
            },
            $set: {
              winnerId: nom.item.user._id,
              winnerName: nom.item.user.name,
              unitNo: nom.item.unitNo,
              school: nom.item.user.school || "GBU",
              scoreBreakdown: nom.item.scoreBreakdown,
            },
          },
          { upsert: true, new: true },
        )
        savedAwards.push(doc)
      }

      return NextResponse.json({
        success: true,
        monthKey,
        awards: savedAwards,
        message: `Generated ${savedAwards.length} nominations for ${monthKey}`,
      })
    }

    return NextResponse.json({ success: false, message: "Invalid action" }, { status: 400 })
  } catch (err: any) {
    console.error("POST /api/admin/awards error:", err)
    return NextResponse.json({ success: false, message: err.message || "Awards error" }, { status: 500 })
  }
}
