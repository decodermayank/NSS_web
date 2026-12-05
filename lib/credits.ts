import mongoose from "mongoose"
import User from "@/models/User"
import VolunteerPoints from "@/models/VolunteerPoints"
import AuditLog from "@/models/AuditLog"
import { BADGE_DEFINITIONS, computeLevelFromXp } from "@/lib/gamification"

export type CreditCategory = "task" | "event" | "leadership" | "digital" | "bonus"

export interface AwardDualCreditInput {
  userId: string | mongoose.Types.ObjectId
  source: string
  sourceId: string | mongoose.Types.ObjectId
  category: CreditCategory
  points: number
  hours?: number
  description: string
  actorId?: string | mongoose.Types.ObjectId
  actorRole?: string
  extraBadges?: string[]
}

export interface AwardDualCreditResult {
  credited: boolean
  duplicate: boolean
  pointsAwarded: number
  hoursAwarded: number
  newTotalPoints: number
  newXp: number
  newLevel: number
  unlockedBadges: string[]
}

export function getMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  return `${year}-${month}`
}

/**
 * Dual Credit Engine:
 * - Enforces idempotency via sourceKey = `${source}_${sourceId}`
 * - Strictly separates Official NSS Service Hours (enrolled volunteers only)
 *   from Excellence Points / XP (volunteers + general campus students)
 * - Updates User XP, Level, and Auto-Badges
 * - Writes an immutable AuditLog entry
 */
export async function awardDualCredit(input: AwardDualCreditInput): Promise<AwardDualCreditResult> {
  const userObjId = new mongoose.Types.ObjectId(input.userId.toString())
  const sourceObjId = new mongoose.Types.ObjectId(input.sourceId.toString())
  const sourceKey = `${input.source}_${sourceObjId.toString()}`
  const monthKey = getMonthKey()

  const user = await User.findById(userObjId)
  if (!user) {
    throw new Error("Target user not found for credit award")
  }

  // General campus students ("student") NEVER receive official NSS Service Hours
  const isEnrolledVolunteer = user.role === "volunteer" || user.role === "user" || user.role === "admin" || user.role === "sub-admin"
  const safePoints = Math.max(0, Math.round(input.points || 0))
  const safeHours = isEnrolledVolunteer ? Math.max(0, Number(input.hours || 0)) : 0

  let vp = await VolunteerPoints.findOne({ volunteerId: userObjId })
  if (!vp) {
    vp = new VolunteerPoints({
      volunteerId: userObjId,
      totalPoints: 0,
      pointsHistory: [],
      achievements: [],
    })
  }

  // Idempotency guard against duplicate crediting
  const alreadyCredited = vp.pointsHistory.some(
    (entry: any) =>
      entry.sourceKey === sourceKey ||
      (entry.source === input.source && entry.sourceId?.toString() === sourceObjId.toString()),
  )

  if (alreadyCredited) {
    return {
      credited: false,
      duplicate: true,
      pointsAwarded: 0,
      hoursAwarded: 0,
      newTotalPoints: vp.totalPoints,
      newXp: user.xp || 0,
      newLevel: user.level || 1,
      unlockedBadges: [],
    }
  }

  if (safePoints > 0) {
    vp.totalPoints = (vp.totalPoints || 0) + safePoints
    vp.pointsHistory.push({
      points: safePoints,
      source: input.source,
      sourceId: sourceObjId,
      sourceKey,
      category: input.category,
      monthKey,
      description: input.description,
      earnedAt: new Date(),
    })
  }

  // Update User XP and Level
  const newXp = (user.xp || 0) + safePoints
  const levelDef = computeLevelFromXp(newXp)
  user.xp = newXp
  user.level = levelDef.level
  user.lastActiveMonth = monthKey

  // Evaluate automatic badges
  const existingBadges = new Set<string>(user.badges || [])
  const unlockedBadges: string[] = []

  const tryUnlock = (badgeId: string) => {
    if (!existingBadges.has(badgeId) && BADGE_DEFINITIONS[badgeId]) {
      existingBadges.add(badgeId)
      unlockedBadges.push(badgeId)
      const def = BADGE_DEFINITIONS[badgeId]
      const hasAch = vp.achievements.some((a: any) => a.achievementId === badgeId)
      if (!hasAch) {
        vp.achievements.push({
          achievementId: def.id,
          name: def.name,
          description: def.description,
          earnedAt: new Date(),
        })
      }
    }
  }

  if (vp.totalPoints >= 100) tryUnlock("century")
  if (vp.totalPoints >= 500) tryUnlock("half_k")
  if (levelDef.level >= 5) tryUnlock("level_5_champion")
  if (input.category === "event") {
    const eventCount = vp.pointsHistory.filter((h: any) => h.category === "event").length
    if (eventCount >= 1) tryUnlock("first_event")
    if (eventCount >= 5) tryUnlock("campus_regular")
  }
  if (input.category === "task") {
    const taskCount = vp.pointsHistory.filter((h: any) => h.category === "task").length
    if (taskCount >= 1) tryUnlock("first_task")
  }
  if (input.category === "digital") {
    tryUnlock("digital_ambassador")
  }
  if (input.extraBadges) {
    for (const b of input.extraBadges) {
      tryUnlock(b)
    }
  }

  user.badges = Array.from(existingBadges)
  await Promise.all([vp.save(), user.save()])

  if (input.actorId) {
    await AuditLog.create({
      actorId: new mongoose.Types.ObjectId(input.actorId.toString()),
      actorRole: input.actorRole || "system",
      action: "DUAL_CREDIT_AWARDED",
      targetType: input.source,
      targetId: sourceObjId.toString(),
      details: `Awarded ${safePoints} pts and ${safeHours} hrs to ${user.name} (${input.description})`,
      metadata: {
        userId: userObjId.toString(),
        category: input.category,
        points: safePoints,
        hours: safeHours,
        unlockedBadges,
      },
    })
  }

  return {
    credited: true,
    duplicate: false,
    pointsAwarded: safePoints,
    hoursAwarded: safeHours,
    newTotalPoints: vp.totalPoints,
    newXp: user.xp,
    newLevel: user.level,
    unlockedBadges,
  }
}
