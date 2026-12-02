import NSSApplication from "@/models/NSSApplication"
import {
  computeEffectiveNssYear,
  getCurrentAcademicSession,
  resolveJoinedAcademicYear,
} from "@/lib/nss-year"

export interface SyncResult {
  session: string
  checked: number
  updated: number
  promotedToSecondYear: number
  markedCompleted: number
}

/**
 * Idempotently syncs `joinedAcademicYear`, `initialNssYear`, `currentNssYear`, and
 * `lastPromotedSession` for all approved volunteers whose `lastPromotedSession`
 * does not match the current academic session (August 1 cutoff) and who do not
 * have a manual admin override (`nssYearOverride: true`).
 */
export async function syncApprovedVolunteerYears(now: Date = new Date()): Promise<SyncResult> {
  const currentSession = getCurrentAcademicSession(now)

  const candidates = await NSSApplication.find({
    status: "approved",
    nssYearOverride: { $ne: true },
    lastPromotedSession: { $ne: currentSession },
  })
    .select("_id enrollment nssEnrollmentYear initialNssYear currentNssYear joinedAcademicYear nssYearOverride reviewedAt submittedAt createdAt")
    .lean()

  if (candidates.length === 0) {
    return {
      session: currentSession,
      checked: 0,
      updated: 0,
      promotedToSecondYear: 0,
      markedCompleted: 0,
    }
  }

  let promotedToSecondYear = 0
  let markedCompleted = 0

  const ops = candidates.map((app: any) => {
    const joinedAcademicYear = resolveJoinedAcademicYear(app, now)
    const initialNssYear =
      app.initialNssYear ||
      (app.nssEnrollmentYear === "second-year" || app.enrollment === "second-year"
        ? "second-year"
        : "first-year")

    const effectiveYear = computeEffectiveNssYear(
      {
        ...app,
        joinedAcademicYear,
        initialNssYear,
      },
      now
    )

    if (effectiveYear === "second-year" && app.currentNssYear !== "second-year") {
      promotedToSecondYear++
    } else if (effectiveYear === "completed" && app.currentNssYear !== "completed") {
      markedCompleted++
    }

    return {
      updateOne: {
        filter: { _id: app._id },
        update: {
          $set: {
            joinedAcademicYear,
            initialNssYear,
            currentNssYear: effectiveYear,
            lastPromotedSession: currentSession,
          },
        },
      },
    }
  })

  await NSSApplication.bulkWrite(ops)

  return {
    session: currentSession,
    checked: candidates.length,
    updated: ops.length,
    promotedToSecondYear,
    markedCompleted,
  }
}
