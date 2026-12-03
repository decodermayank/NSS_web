"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Loader2,
  User,
  Mail,
  Phone,
  Building2,
  Hash,
  Briefcase,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Calendar,
  Droplets,
  Award,
  Copy,
  Check,
  ExternalLink,
  BadgeCheck,
  GraduationCap,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

export interface VerifiedVolunteer {
  id: string
  serialNumber?: string
  name: string
  nameHindi?: string
  role: string
  photo?: string
  unitNo?: string
  institution?: string
  schoolName?: string
  rollNo?: string
  formNo?: string
  enrollment?: string
  bloodGroup?: string
  project?: string
  programOfficerName?: string
  emailMasked?: string
  mobileMasked?: string
  dateOfIssue?: string
}

interface VerificationState {
  mode: "verified" | "revoked" | "pending" | "legacy" | "error"
  volunteer?: VerifiedVolunteer
  verifiedAt?: string
  message?: string
}

function formatEnrollment(val?: string) {
  if (!val) return ""
  if (val === "first-year") return "1st Year"
  if (val === "second-year") return "2nd Year"
  if (val === "completed") return "Completed"
  return val
}

function maskEmail(email?: string): string {
  if (!email || !email.includes("@")) return ""
  const [local, domain] = email.split("@")
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`
  return `${local.slice(0, 2)}${"•".repeat(Math.min(local.length - 2, 5))}@${domain}`
}

function maskMobile(mobile?: string): string {
  if (!mobile) return ""
  const digits = mobile.replace(/\D/g, "")
  if (digits.length < 6) return "••••••"
  return `${digits.slice(0, 2)}${"•".repeat(digits.length - 5)}${digits.slice(-3)}`
}

function buildCanonicalPath(v: VerifiedVolunteer): string | null {
  const idOrSerial = (v.serialNumber || v.formNo || v.id || "").trim()
  if (!idOrSerial) return null
  const rawUnit = v.unitNo
    ? String(v.unitNo)
        .replace(/^unit\s*/i, "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
    : ""
  const unitSegment = rawUnit ? `unit-${rawUnit}` : "unit-nss"
  const nameSlug =
    (v.name || "volunteer")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "volunteer"
  return `/${unitSegment}/${encodeURIComponent(idOrSerial)}/${nameSlug}`
}

export default function VolunteerVerificationView({
  segments,
}: {
  segments: string[]
}) {
  const [loading, setLoading] = useState(true)
  const [state, setState] = useState<VerificationState>({ mode: "error" })
  const [imgError, setImgError] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function verify() {
      setLoading(true)

      if (segments.length === 0) {
        if (!cancelled) {
          setState({ mode: "error", message: "Invalid QR code link." })
          setLoading(false)
        }
        return
      }

      // Check for legacy JSON QR payload in single segment
      const firstDecoded = decodeURIComponent(segments[0] || "")
      if (segments.length === 1 && firstDecoded.trim().startsWith("{")) {
        try {
          const parsed = JSON.parse(firstDecoded)
          if (parsed?.id && /^[a-f\d]{24}$/i.test(String(parsed.id))) {
            const res = await fetch(`/api/verify/${encodeURIComponent(parsed.id)}`, {
              cache: "no-store",
            })
            const json = await res.json()
            if (res.ok && json.volunteer) {
              if (!cancelled) {
                const canonical = buildCanonicalPath(json.volunteer)
                if (canonical && typeof window !== "undefined") {
                  window.history.replaceState(null, "", canonical)
                }
                setState({
                  mode: json.verified
                    ? "verified"
                    : json.status === "revoked"
                      ? "revoked"
                      : "pending",
                  volunteer: json.volunteer,
                  verifiedAt: json.verifiedAt,
                })
                setLoading(false)
              }
              return
            }
          }

          if (!cancelled) {
            setState({
              mode: "legacy",
              volunteer: {
                id: parsed.id || "",
                name: parsed.name || "NSS Volunteer",
                role: parsed.role || "Volunteer",
                institution: parsed.institution || "",
                rollNo: parsed.rollNo || "",
                project: parsed.project || "",
                emailMasked: maskEmail(parsed.email),
                mobileMasked: maskMobile(parsed.mobile),
              },
              message: "Legacy QR code format (offline data).",
            })
            setLoading(false)
          }
          return
        } catch {
          // Fall through to ID extraction
        }
      }

      // Smart patterned URL: /unit-<n>/<serial-or-id>/<name-slug> or /qr/<serial-or-id>
      let volunteerId = ""
      if (segments[0]?.toLowerCase().startsWith("unit-") && segments[1]) {
        volunteerId = decodeURIComponent(segments[1]).trim()
      } else {
        volunteerId = decodeURIComponent(segments[0] || "").trim()
      }

      if (!volunteerId || volunteerId.length < 2) {
        if (!cancelled) {
          setState({
            mode: "error",
            message: "Invalid or unrecognized volunteer verification ID.",
          })
          setLoading(false)
        }
        return
      }

      try {
        const res = await fetch(`/api/verify/${encodeURIComponent(volunteerId)}`, {
          cache: "no-store",
        })
        const json = await res.json()

        if (!res.ok || !json.volunteer) {
          if (!cancelled) {
            setState({
              mode: "error",
              message: json.message || "No matching NSS volunteer record found.",
            })
            setLoading(false)
          }
          return
        }

        if (!cancelled) {
          const canonical = buildCanonicalPath(json.volunteer)
          if (canonical && typeof window !== "undefined") {
            window.history.replaceState(null, "", canonical)
          }
          setState({
            mode: json.verified
              ? "verified"
              : json.status === "revoked"
                ? "revoked"
                : "pending",
            volunteer: json.volunteer,
            verifiedAt: json.verifiedAt,
          })
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setState({
            mode: "error",
            message: "Unable to reach the verification server. Please try again.",
          })
          setLoading(false)
        }
      }
    }

    verify()
    return () => {
      cancelled = true
    }
  }, [segments])

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard errors on restricted browsers
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 px-4">
        <div className="text-center space-y-3">
          <Loader2 className="animate-spin w-10 h-10 text-primary mx-auto" />
          <p className="text-sm font-medium text-muted-foreground">
            Verifying NSS volunteer credentials...
          </p>
        </div>
      </div>
    )
  }

  if (state.mode === "error" || !state.volunteer) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-red-50/40 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 px-4 py-8">
        <Card className="w-full max-w-md shadow-xl border-red-200 dark:border-red-900/50 overflow-hidden">
          <div className="bg-red-600 text-white px-5 py-4 flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <div>
              <h1 className="font-bold text-base sm:text-lg leading-tight">
                Verification Failed
              </h1>
              <p className="text-xs text-red-100">Official NSS Identity Check</p>
            </div>
          </div>
          <CardContent className="p-5 sm:p-6 space-y-5 text-center">
            <p className="text-sm text-muted-foreground">
              {state.message || "This QR code does not match an active NSS volunteer record."}
            </p>
            <Link
              href="/"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              Visit NSS Portal
              <ExternalLink className="w-4 h-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const v = state.volunteer

  const bannerConfig = {
    verified: {
      bg: "bg-emerald-600 dark:bg-emerald-700",
      icon: ShieldCheck,
      title: "Verified NSS Volunteer",
      subtitle: state.verifiedAt
        ? `Checked ${new Date(state.verifiedAt).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}`
        : "Active Official Record",
    },
    revoked: {
      bg: "bg-red-600 dark:bg-red-700",
      icon: ShieldAlert,
      title: "Inactive / Revoked ID",
      subtitle: "This volunteer is no longer active in NSS",
    },
    pending: {
      bg: "bg-amber-600 dark:bg-amber-700",
      icon: AlertTriangle,
      title: "Verification Pending",
      subtitle: "Application is not yet approved",
    },
    legacy: {
      bg: "bg-amber-600 dark:bg-amber-700",
      icon: AlertTriangle,
      title: "Legacy QR Code",
      subtitle: "Printed before live verification",
    },
  }[state.mode]

  const BannerIcon = bannerConfig.icon

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/70 to-indigo-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 py-5 px-3 sm:py-10 sm:px-4">
      <div className="w-full max-w-xl mx-auto space-y-4">
        {/* Top Institutional Header */}
        <div className="flex items-center justify-center gap-3 text-center px-2">
          <img
            src="/nssLogo.png"
            alt="NSS Logo"
            className="w-10 h-10 sm:w-12 sm:h-12 object-contain shrink-0"
          />
          <div className="text-left min-w-0">
            <h1 className="text-base sm:text-xl font-bold text-foreground leading-tight truncate">
              National Service Scheme
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground truncate">
              {v.institution || "Gautam Buddha University"}
            </p>
          </div>
        </div>

        {/* Main Identity Card */}
        <Card className="shadow-2xl border-0 overflow-hidden rounded-2xl bg-white dark:bg-slate-900">
          {/* Verification Status Banner */}
          <div
            className={`${bannerConfig.bg} text-white px-4 py-3 sm:px-6 flex items-center justify-between gap-2`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <BannerIcon className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-semibold leading-tight truncate">
                  {bannerConfig.title}
                </p>
                <p className="text-[11px] sm:text-xs text-white/85 truncate">
                  {bannerConfig.subtitle}
                </p>
              </div>
            </div>
            {v.unitNo && (
              <span className="shrink-0 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-semibold tracking-wide">
                {v.unitNo}
              </span>
            )}
          </div>

          {/* Volunteer Hero (Photo + Name + Badges) */}
          <div className="px-4 py-5 sm:px-6 sm:py-6 bg-gradient-to-b from-slate-50/90 to-white dark:from-slate-800/50 dark:to-slate-900 border-b border-border/60">
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 text-center sm:text-left">
              <div className="relative shrink-0">
                <div className="p-1 rounded-xl bg-white dark:bg-slate-800 border border-border/70 shadow-md">
                  {v.photo && !imgError ? (
                    <img
                      src={v.photo}
                      alt={v.name}
                      onError={() => setImgError(true)}
                      className="w-[88px] h-[108px] rounded-lg object-cover object-top bg-muted block"
                    />
                  ) : (
                    <div className="w-[88px] h-[108px] rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                      <User className="w-9 h-9" />
                    </div>
                  )}
                </div>
                {state.mode === "verified" && (
                  <span
                    title="Verified"
                    className="absolute -bottom-2 -right-2 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900 shadow-sm"
                  >
                    <BadgeCheck className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight break-words">
                  {v.name}
                </h2>
                {v.nameHindi && (
                  <p className="text-sm text-muted-foreground">{v.nameHindi}</p>
                )}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                    <Award className="w-3.5 h-3.5" />
                    {v.role}
                  </span>
                  {v.enrollment && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                      {formatEnrollment(v.enrollment)}
                    </span>
                  )}
                  {v.bloodGroup && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-700 dark:text-rose-300">
                      <Droplets className="w-3 h-3" />
                      {v.bloodGroup}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Details Grid */}
          <CardContent className="p-4 sm:p-6 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-muted/45 border border-border/40">
                <Hash className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Roll Number / ID</p>
                  <p className="text-sm font-semibold text-foreground break-words">
                    {v.rollNo || "N/A"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-muted/45 border border-border/40">
                <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Institution</p>
                  <p className="text-sm font-semibold text-foreground break-words">
                    {v.institution || "N/A"}
                  </p>
                </div>
              </div>

              {v.schoolName && (
                <div className="sm:col-span-2 flex items-start gap-3 p-3.5 rounded-xl bg-muted/45 border border-border/40">
                  <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">School</p>
                    <p className="text-sm font-semibold text-foreground break-words">
                      {v.schoolName}
                    </p>
                  </div>
                </div>
              )}

              {v.project && (
                <div className="sm:col-span-2 flex items-start gap-3 p-3.5 rounded-xl bg-muted/45 border border-border/40">
                  <Briefcase className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Assigned Project</p>
                    <p className="text-sm font-semibold text-foreground break-words">
                      {v.project}
                    </p>
                  </div>
                </div>
              )}

              {v.emailMasked && (
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-muted/45 border border-border/40">
                  <Mail className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Email (Protected)</p>
                    <p className="text-sm font-medium text-foreground break-all">
                      {v.emailMasked}
                    </p>
                  </div>
                </div>
              )}

              {v.mobileMasked && (
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-muted/45 border border-border/40">
                  <Phone className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Mobile (Protected)</p>
                    <p className="text-sm font-medium text-foreground">
                      {v.mobileMasked}
                    </p>
                  </div>
                </div>
              )}

              {v.programOfficerName && (
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-muted/45 border border-border/40">
                  <User className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Program Officer</p>
                    <p className="text-sm font-medium text-foreground break-words">
                      {v.programOfficerName}
                    </p>
                  </div>
                </div>
              )}

              {v.dateOfIssue && (
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-muted/45 border border-border/40">
                  <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Date of Issue</p>
                    <p className="text-sm font-medium text-foreground">
                      {v.dateOfIssue}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* ID Card Serial Number / Volunteer ID Bar */}
            {(v.serialNumber || v.formNo || v.id) && (
              <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                    {v.serialNumber || v.formNo ? "ID Card Serial No." : "Volunteer ID"}
                  </p>
                  <p className="text-xs sm:text-sm font-mono font-semibold text-primary break-all">
                    {v.serialNumber || v.formNo || v.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors shrink-0 self-start sm:self-center"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Link
                    </>
                  )}
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bottom Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-medium shadow-md hover:bg-primary/90 transition-colors"
          >
            Visit NSS Portal
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
