export type CertEligibilityState =
  | "disabled"
  | "manual"
  | "waiting_end"
  | "not_qualified"
  | "qualified"

export function generateSerialNumber(
  customPrefix: string | undefined,
  title: string,
  sourceType: "quiz" | "event" | "volunteer_tenure",
  sequenceNum: number
): string {
  const padded = String(sequenceNum).padStart(4, "0")
  if (customPrefix && customPrefix.trim().length > 0) {
    const clean = customPrefix.trim()
    return clean.endsWith("-") ? `${clean}${padded}` : `${clean}-${padded}`
  }
  const typeTag =
    sourceType === "quiz" ? "QZ" : sourceType === "event" ? "EVT" : "TEN"
  const slugCode = (title || "NSS")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6)
    .padEnd(3, "X")
  const year = new Date().getFullYear()
  return `NSS-${typeTag}-${slugCode}-${year}-${padded}`
}

export function checkCriteriaMet(
  criteriaType: "percentage" | "score" | "participation",
  minPercentage: number,
  minScore: number,
  score: number,
  percentage: number
): boolean {
  if (criteriaType === "participation") return true
  if (criteriaType === "score") return score >= (minScore ?? 0)
  return percentage >= (minPercentage ?? 50)
}

export function evaluateQuizCertState(params: {
  certMode: "instant" | "after_end" | "manual" | "disabled"
  certCriteriaType: "percentage" | "score" | "participation"
  certMinPercentage: number
  certMinScore: number
  quizStatus: "draft" | "active" | "completed"
  quizEndTime: Date | string
  score: number
  percentage: number
  hasCertificateRecord: boolean
}): CertEligibilityState {
  if (params.hasCertificateRecord) return "qualified"
  if (params.certMode === "disabled") return "disabled"
  if (params.certMode === "manual") return "manual"

  const now = Date.now()
  const endMs = new Date(params.quizEndTime).getTime()
  if (
    params.certMode === "after_end" &&
    now < endMs &&
    params.quizStatus !== "completed"
  ) {
    return "waiting_end"
  }

  const meets = checkCriteriaMet(
    params.certCriteriaType,
    params.certMinPercentage,
    params.certMinScore,
    params.score,
    params.percentage
  )
  return meets ? "qualified" : "not_qualified"
}

export function buildLinkedInCertUrl(params: {
  title: string
  issuedAt: Date | string
  certNumber: string
  verifyUrl: string
}): string {
  const dt = new Date(params.issuedAt)
  const issueYear = String(dt.getFullYear())
  const issueMonth = String(dt.getMonth() + 1)
  const url = new URL("https://www.linkedin.com/profile/add")
  url.searchParams.set("startTask", "CERTIFICATION_NAME")
  url.searchParams.set("name", params.title)
  url.searchParams.set("organizationName", "NSS Gautam Buddha University")
  url.searchParams.set("issueYear", issueYear)
  url.searchParams.set("issueMonth", issueMonth)
  url.searchParams.set("certUrl", params.verifyUrl)
  url.searchParams.set("certId", params.certNumber)
  return url.toString()
}
