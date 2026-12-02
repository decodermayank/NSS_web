export type NssYearValue = "first-year" | "second-year" | "completed"

/**
 * Academic year / NSS nomination cycle starts on August 1 each year.
 * Month is 0-indexed in JS Date (7 = August).
 */
export const NSS_SESSION_START_MONTH = 7

/**
 * Returns the starting calendar year of the academic session for a given date.
 * Example:
 *  - 2026-07-31 -> 2025 (Session 2025-26)
 *  - 2026-08-01 -> 2026 (Session 2026-27)
 */
export function getAcademicSessionStartYear(dateInput?: Date | string | null): number {
  const d = dateInput ? new Date(dateInput) : new Date()
  if (Number.isNaN(d.getTime())) {
    const now = new Date()
    return now.getMonth() >= NSS_SESSION_START_MONTH ? now.getFullYear() : now.getFullYear() - 1
  }
  const year = d.getFullYear()
  return d.getMonth() >= NSS_SESSION_START_MONTH ? year : year - 1
}

/**
 * Formats a session start year into "YYYY-YY", e.g. 2026 -> "2026-27".
 */
export function formatAcademicSession(startYear: number): string {
  const nextShort = String((startYear + 1) % 100).padStart(2, "0")
  return `${startYear}-${nextShort}`
}

/**
 * Returns the current academic session string, e.g. "2026-27".
 */
export function getCurrentAcademicSession(now: Date = new Date()): string {
  return formatAcademicSession(getAcademicSessionStartYear(now))
}

/**
 * Parses a session string like "2025-26" into its start year (2025).
 */
export function parseAcademicSessionStartYear(sessionStr?: string | null): number | null {
  if (!sessionStr) return null
  const match = /^(\d{4})-\d{2}$/.exec(sessionStr.trim())
  if (!match) return null
  return Number.parseInt(match[1], 10)
}

export interface NssYearSource {
  enrollment?: string | null
  nssEnrollmentYear?: string | null
  initialNssYear?: string | null
  currentNssYear?: string | null
  joinedAcademicYear?: string | null
  nssYearOverride?: boolean | null
  reviewedAt?: Date | string | null
  submittedAt?: Date | string | null
  createdAt?: Date | string | null
}

/**
 * Determines the volunteer's joined academic session string from explicit field or approval/submission date.
 */
export function resolveJoinedAcademicYear(source: NssYearSource, now: Date = new Date()): string {
  const parsed = parseAcademicSessionStartYear(source.joinedAcademicYear)
  if (parsed !== null) {
    return formatAcademicSession(parsed)
  }
  const anchorDate = source.reviewedAt || source.submittedAt || source.createdAt || now
  return formatAcademicSession(getAcademicSessionStartYear(anchorDate))
}

/**
 * Computes the volunteer's effective NSS year for the current academic session (August cutoff).
 *
 * Rules (maximum 2 years of active NSS tenure):
 * - If admin manually overrode the year (`nssYearOverride === true`) and `currentNssYear` is set, honour it.
 * - `first-year` in session S:
 *     - same session (elapsed 0) -> "first-year"
 *     - next session (elapsed 1) -> "second-year"
 *     - elapsed >= 2             -> "completed"
 * - `second-year` in session S:
 *     - same session (elapsed 0) -> "second-year"
 *     - elapsed >= 1             -> "completed"
 */
export function computeEffectiveNssYear(source: NssYearSource, now: Date = new Date()): NssYearValue {
  if (
    source.nssYearOverride &&
    (source.currentNssYear === "first-year" ||
      source.currentNssYear === "second-year" ||
      source.currentNssYear === "completed")
  ) {
    return source.currentNssYear
  }

  const baseYear = source.initialNssYear || source.nssEnrollmentYear || source.enrollment || "first-year"
  const currentStart = getAcademicSessionStartYear(now)
  const joinedStr = resolveJoinedAcademicYear(source, now)
  const joinedStart = parseAcademicSessionStartYear(joinedStr) ?? currentStart
  const yearsElapsed = Math.max(0, currentStart - joinedStart)

  if (baseYear === "second-year") {
    return yearsElapsed >= 1 ? "completed" : "second-year"
  }

  if (yearsElapsed === 0) return "first-year"
  if (yearsElapsed === 1) return "second-year"
  return "completed"
}

/**
 * Human-readable label for NSS year values.
 */
export function formatNssYearLabel(year?: string | null): string {
  switch (year) {
    case "first-year":
      return "1st Year"
    case "second-year":
      return "2nd Year"
    case "completed":
      return "Completed (2 Yrs)"
    default:
      return year || "N/A"
  }
}
