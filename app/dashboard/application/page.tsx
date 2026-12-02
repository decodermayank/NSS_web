"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Loader2, FileText, Download, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { formatNssYearLabel } from "@/lib/nss-year"

interface Application {
  _id: string
  formNo: string
  institutionName: string
  nameEnglish: string
  status: string
  [key: string]: any
}

export default function ApplicationPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [application, setApplication] = useState<Application | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (status === "loading") return
    const user = session?.user as any
    if (!user) {
      router.replace("/login")
      return
    }
    fetchApplication()
  }, [session, status, router])

  const fetchApplication = async () => {
    try {
      const res = await fetch("/api/volunteer/application")
      const data = await res.json()
      if (data.success && data.application) {
        setApplication(data.application)
      }
    } catch (error) {
      console.error("Error fetching application:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading || status === "loading") {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin w-8 h-8 text-primary" />
      </div>
    )
  }

  if (!application) {
    return (
      <div className="p-6 text-center">
        <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-foreground mb-2">No Application Found</h3>
        <p className="text-muted-foreground mb-4">You haven't submitted an application yet.</p>
        <Link
          href="/register"
          className="inline-flex items-center px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
        >
          Apply Now
        </Link>
      </div>
    )
  }

  return (
    <div className="p-3 sm:p-5 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-4 sm:space-y-6 animate-in fade-in duration-300">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-all w-fit shadow-xs mb-2"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </Link>

      <div className="bg-card rounded-2xl border border-border p-5 sm:p-6 shadow-xs space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center">
            <FileText className="w-5 h-5 sm:w-6 sm:h-6 mr-2.5 text-primary shrink-0" />
            <span>My Application</span>
          </h1>
          {application.status === "approved" && (
            <a
              href={`/api/generate-pdf?id=${application._id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium"
            >
              <Download className="w-4 h-4 mr-2" />
              Download PDF
            </a>
          )}
        </div>

        {/* Basic summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Application Number</p>
            <p className="text-lg font-semibold text-foreground">{application.formNo}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <p className="text-lg font-semibold text-foreground capitalize">
              {application.status.replace("-", " ")}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Institution</p>
            <p className="text-lg font-semibold text-foreground">{application.institutionName}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Name (English)</p>
            <p className="text-lg font-semibold text-foreground">{application.nameEnglish}</p>
          </div>
        </div>

        {/* Full application details (excluding profile-completion uploads) */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 border-t border-border pt-4">
          <div>
            <p className="text-xs text-muted-foreground">Unit Number</p>
            <p className="text-sm font-medium text-foreground">{application.unitNo || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Current NSS Year</p>
            <p className="text-sm font-semibold text-foreground">
              {formatNssYearLabel(application.currentNssYear || application.enrollment)}
              {application.currentAcademicSession ? ` (${application.currentAcademicSession})` : ""}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Initial Enrollment (At Joining)</p>
            <p className="text-sm font-medium text-foreground">
              {formatNssYearLabel(application.initialNssYear || application.enrollment)}
              {application.joinedAcademicYear ? ` • Joined ${application.joinedAcademicYear}` : ""}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">School</p>
            <p className="text-sm font-medium text-foreground">{application.schoolName || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Mobile Number</p>
            <p className="text-sm font-medium text-foreground">{application.mobileNo || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Email</p>
            <p className="text-sm font-medium text-foreground break-all">{application.emailId || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Submitted At</p>
            <p className="text-sm font-medium text-foreground">
              {application.submittedAt
                ? new Date(application.submittedAt).toLocaleString("en-IN")
                : "—"}
            </p>
          </div>
          {application.reviewedAt && (
            <div>
              <p className="text-xs text-muted-foreground">Reviewed At</p>
              <p className="text-sm font-medium text-foreground">
                {new Date(application.reviewedAt).toLocaleString("en-IN")}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

