import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import dbConnect from "@/lib/mongodb"
import { getPortalConfig } from "@/lib/portalConfig"
import { requireAdminSession } from "@/lib/adminGuard"
import AuditLog from "@/models/AuditLog"

export async function GET() {
  try {
    const { error } = await requireAdminSession()
    if (error) return error

    await dbConnect()
    const config = await getPortalConfig()
    return NextResponse.json({ success: true, config })
  } catch (err: any) {
    console.error("GET /api/admin/portal-config error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to load config" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { error, session } = await requireAdminSession()
    if (error) return error

    const body = await request.json()
    await dbConnect()
    const config = await getPortalConfig()

    if (body.rubricWeights) {
      const rw = body.rubricWeights
      const sum =
        Number(rw.completion || 0) +
        Number(rw.timeliness || 0) +
        Number(rw.quality || 0) +
        Number(rw.initiative || 0) +
        Number(rw.teamwork || 0)

      if (sum !== 100) {
        return NextResponse.json(
          { success: false, message: `Rubric weights must total 100% (currently ${sum}%)` },
          { status: 400 },
        )
      }
      config.rubricWeights = {
        completion: Number(rw.completion),
        timeliness: Number(rw.timeliness),
        quality: Number(rw.quality),
        initiative: Number(rw.initiative),
        teamwork: Number(rw.teamwork),
      }
    }

    if (body.antiMonopoly) {
      config.antiMonopoly = {
        maxActiveTasksPerVolunteer: Math.max(1, Number(body.antiMonopoly.maxActiveTasksPerVolunteer ?? 3)),
        highValueCooldownDays: Math.max(0, Number(body.antiMonopoly.highValueCooldownDays ?? 7)),
      }
    }

    if (body.leaderboard) {
      config.leaderboard = {
        publicVisible: Boolean(body.leaderboard.publicVisible),
      }
    }

    if (body.monthlyAwardWeights) {
      const mw = body.monthlyAwardWeights
      const sum =
        Number(mw.taskQuality || 0) +
        Number(mw.timeliness || 0) +
        Number(mw.events || 0) +
        Number(mw.leadership || 0) +
        Number(mw.social || 0) +
        Number(mw.initiative || 0)
      if (sum !== 100) {
        return NextResponse.json(
          { success: false, message: `Monthly award weights must total 100% (currently ${sum}%)` },
          { status: 400 },
        )
      }
      config.monthlyAwardWeights = {
        taskQuality: Number(mw.taskQuality),
        timeliness: Number(mw.timeliness),
        events: Number(mw.events),
        leadership: Number(mw.leadership),
        social: Number(mw.social),
        initiative: Number(mw.initiative),
      }
    }

    config.updatedBy = new mongoose.Types.ObjectId(session.user.id)
    await config.save()

    await AuditLog.create({
      actorId: new mongoose.Types.ObjectId(session.user.id),
      actorRole: session.user.role,
      action: "PORTAL_CONFIG_UPDATED",
      targetType: "PortalConfig",
      targetId: config._id.toString(),
      details: "Updated portal rubric, anti-monopoly, or leaderboard configuration",
    })

    return NextResponse.json({ success: true, config })
  } catch (err: any) {
    console.error("PATCH /api/admin/portal-config error:", err)
    return NextResponse.json({ success: false, message: err.message || "Failed to update config" }, { status: 500 })
  }
}
