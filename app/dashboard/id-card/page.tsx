"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Download, Eye, Loader2, AlertCircle, CheckCircle2, CreditCard, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"

export default function VolunteerIDCardPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [idCardUrl, setIdCardUrl] = useState<string | null>(null)
  const [eligibility, setEligibility] = useState<{
    eligible: boolean
    reason?: string
  } | null>(null)

  useEffect(() => {
    if (status === "loading") return

    const user = session?.user as any
    if (!user) {
      router.replace("/login")
      return
    }

    if (!["volunteer", "user", "sub-admin", "admin"].includes(user.role)) {
      router.replace("/")
      return
    }

    checkEligibility()
  }, [session, status, router])

  const checkEligibility = async () => {
    try {
      const res = await fetch("/api/volunteer/profile")
      const profileData = await res.json()

      if (!profileData.success) {
        setEligibility({ eligible: false, reason: "Failed to load profile data" })
        setLoading(false)
        return
      }

      // Check profile completion
      if (profileData.completion?.percent < 100) {
        setEligibility({
          eligible: false,
          reason: "Please complete your profile first (100% required)",
        })
        setLoading(false)
        return
      }

      // Check project selection
      const projectRes = await fetch("/api/volunteer/projects")
      const projectData = await projectRes.json()

      if (!projectData.success || !projectData.selectedProject) {
        setEligibility({
          eligible: false,
          reason: "Please select a project first",
        })
        setLoading(false)
        return
      }

      setEligibility({ eligible: true })
    } catch (error) {
      console.error("Error checking eligibility:", error)
      setEligibility({ eligible: false, reason: "Failed to check eligibility" })
    } finally {
      setLoading(false)
    }
  }

  const handleViewIDCard = async () => {
    setGenerating(true)
    setError(null)
    setIdCardUrl(null)

    try {
      const res = await fetch("/api/volunteer/id-card")
      
      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.message || "Failed to generate ID card")
      }

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      setIdCardUrl(url)

      // Open in new tab
      window.open(url, "_blank")
    } catch (err: any) {
      setError(err.message || "Failed to generate ID card")
    } finally {
      setGenerating(false)
    }
  }

  const handleDownloadIDCard = async () => {
    setGenerating(true)
    setError(null)

    try {
      const res = await fetch("/api/volunteer/id-card")
      
      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.message || "Failed to generate ID card")
      }

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      
      // Create download link
      const link = document.createElement("a")
      link.href = url
      link.download = `NSS_ID_Card_${(session?.user as any)?.name?.replace(/\s+/g, "_") || "Volunteer"}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      // Clean up
      setTimeout(() => URL.revokeObjectURL(url), 100)
    } catch (err: any) {
      setError(err.message || "Failed to download ID card")
    } finally {
      setGenerating(false)
    }
  }

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin w-8 h-8 text-primary" />
      </div>
    )
  }

  return (
    <div className="p-3 sm:p-5 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-4 sm:space-y-6 animate-in fade-in duration-300">
      <button
        onClick={() => router.push("/dashboard")}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-all w-fit shadow-xs"
      >
        <ArrowRight className="w-4 h-4 rotate-180" />
        <span>Back to Dashboard</span>
      </button>

      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs">
        <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-foreground flex items-center gap-2.5 sm:gap-3 tracking-tight">
          <CreditCard className="w-7 h-7 sm:w-8 sm:h-8 text-primary shrink-0" />
          <span>Official NSS Identity Card</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1 sm:mt-1.5">
          Generate, preview, and download your verified university NSS Volunteer Identity Card
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {eligibility && !eligibility.eligible && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>ID Card Not Available:</strong> {eligibility.reason}
            {eligibility.reason?.includes("profile") && (
              <Button
                variant="link"
                className="ml-2 p-0 h-auto inline-flex items-center"
                onClick={() => router.push("/dashboard/profile")}
              >
                Complete Profile
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            )}
            {eligibility.reason?.includes("project") && (
              <Button
                variant="link"
                className="ml-2 p-0 h-auto inline-flex items-center"
                onClick={() => router.push("/dashboard/projects")}
              >
                Select Project
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg sm:text-xl">ID Card Generation</CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Your ID card will be generated with all your verified information
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0 space-y-4 sm:space-y-6">
          {eligibility?.eligible ? (
            <>
              <div className="bg-muted/50 rounded-xl p-4 sm:p-6 border border-border">
                <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 sm:gap-4">
                  <div className="flex-shrink-0">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 bg-primary/10 rounded-full flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground text-sm sm:text-base mb-1 sm:mb-2">You're eligible!</h3>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      Your profile is complete and you have selected a project. You can now generate your NSS Identity Card.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <Button
                  onClick={handleViewIDCard}
                  disabled={generating}
                  className="w-full h-12"
                  size="lg"
                >
                  {generating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Eye className="mr-2 h-4 w-4" />
                      View ID Card
                    </>
                  )}
                </Button>

                <Button
                  onClick={handleDownloadIDCard}
                  disabled={generating}
                  variant="outline"
                  className="w-full h-12"
                  size="lg"
                >
                  {generating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Download className="mr-2 h-4 w-4" />
                      Download ID Card
                    </>
                  )}
                </Button>
              </div>

              {idCardUrl && (
                <div className="mt-4 p-4 bg-muted/30 rounded-lg border border-border">
                  <p className="text-sm text-muted-foreground mb-2">
                    ID Card opened in a new tab. If it didn't open,{" "}
                    <a
                      href={idCardUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      click here
                    </a>
                    .
                  </p>
                </div>
              )}

              <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <h4 className="font-semibold text-foreground mb-2 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-blue-600" />
                  Important Information
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Your ID card includes your photo, signature, and verified information</li>
                  <li>Keep your ID card safe and carry it during NSS activities</li>
                  <li>Report loss or damage immediately to your coordinator</li>
                  <li>The ID card is valid only for the current academic year</li>
                </ul>
              </div>
            </>
          ) : (
            <div className="text-center py-8">
              <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                Please complete all requirements to generate your ID card.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

