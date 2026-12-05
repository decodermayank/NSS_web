"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { useSession } from "next-auth/react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Calendar,
  MapPin,
  Users,
  QrCode,
  Download,
  Loader2,
  ArrowLeft,
  Clock,
  CheckCircle2,
  Share2,
  AlertCircle,
} from "lucide-react"
import { toast } from "sonner"

export default function PublicEventDetailPage() {
  const params = useParams<{ slug: string }>()
  const slug = params?.slug
  const { data: session } = useSession()
  const user = session?.user as any
  const isLoggedInVolunteer = Boolean(user?.id && ["volunteer", "admin", "sub-admin"].includes(user?.role))

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [event, setEvent] = useState<any | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [studentForm, setStudentForm] = useState({
    name: "",
    rollNo: "",
    school: "",
    semester: "",
    phone: "",
    email: "",
  })

  const [passData, setPassData] = useState<{
    ticketCode: string
    qrDataUrl: string
    eventTitle: string
    participantName?: string
    participantEmail?: string
  } | null>(null)

  const loadEvent = async () => {
    if (!slug) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await fetch(`/api/public/events/${encodeURIComponent(slug)}`)
      const data = await res.json()
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || "Event not found")
        setEvent(null)
        return
      }
      setEvent(data.event)
      if (data.event?.myRegistration?.registrationStatus === "registered" && data.event?.myQrDataUrl) {
        setPassData({
          ticketCode: data.event.myRegistration.ticketCode,
          qrDataUrl: data.event.myQrDataUrl,
          eventTitle: data.event.title,
          participantName: user?.name || data.event.myRegistration?.studentDetails?.name,
          participantEmail: user?.email || data.event.myRegistration?.studentDetails?.email,
        })
      }
    } catch {
      setErrorMsg("Failed to load event details")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadEvent()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  const handleRegister = async () => {
    if (!event) return
    setSubmitting(true)
    try {
      const payload: any = { eventId: event._id }
      if (!isLoggedInVolunteer) {
        payload.studentDetails = studentForm
      }

      const res = await fetch("/api/public/events/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Registration failed")
        return
      }

      setPassData({
        ticketCode: data.ticketCode,
        qrDataUrl: data.qrDataUrl,
        eventTitle: data.eventTitle || event.title,
        participantName: data.participantName || user?.name || studentForm.name,
        participantEmail: data.participantEmail || user?.email || studentForm.email,
      })
      toast.success(
        data.participantEmail
          ? `Registration confirmed! QR Pass sent to ${data.participantEmail}.`
          : "Registration confirmed! Your QR Pass is ready.",
      )
      await loadEvent()
    } catch {
      toast.error("Network error during registration")
    } finally {
      setSubmitting(false)
    }
  }

  const downloadQR = () => {
    if (!passData?.qrDataUrl) return
    const link = document.createElement("a")
    link.href = passData.qrDataUrl
    link.download = `${passData.ticketCode}.png`
    link.click()
  }

  const copyShareLink = () => {
    if (typeof window === "undefined") return
    navigator.clipboard.writeText(window.location.href)
    toast.success("Public event link copied!")
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50">
      <header className="bg-white border-b sticky top-0 z-20 w-full">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/events-and-quizzes" className="text-slate-600 hover:text-slate-900 shrink-0" title="Back to Events & Quizzes">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <img src="/nssLogo.png" alt="NSS GBU" className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0" />
            <div className="min-w-0">
              <h1 className="font-bold text-xs sm:text-base text-slate-900 truncate">GBU Campus Event</h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">NSS Gautam Buddha University</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={copyShareLink} className="gap-1.5 text-xs">
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share Event</span>
            </Button>
            <Link href="/events-and-quizzes">
              <Button variant="ghost" size="sm" className="text-xs">
                Events &amp; Quizzes
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3 sm:px-4 py-6 sm:py-8">
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : errorMsg || !event ? (
          <Card className="max-w-lg mx-auto text-center py-10">
            <CardContent className="space-y-4">
              <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">{errorMsg || "Event not found"}</h2>
              <p className="text-sm text-slate-500">
                This event may be private to NSS volunteers or no longer available.
              </p>
              <div className="flex justify-center gap-2">
                <Link href="/events">
                  <Button variant="outline">Browse Public Events</Button>
                </Link>
                <Link href="/login">
                  <Button>Volunteer Login</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left: Poster / Branded Hero + Event Details */}
            <div className="lg:col-span-7 space-y-6">
              <Card className="overflow-hidden border-slate-200/80 shadow-sm">
                {event.posterUrl ? (
                  <div className="relative aspect-video w-full bg-slate-950 overflow-hidden">
                    <img
                      src={event.posterUrl}
                      alt={event.title}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                      <Badge className="bg-white/95 text-slate-900 border-0 shadow-xs capitalize font-semibold">
                        {event.status}
                      </Badge>
                      {event.xpReward ? (
                        <Badge className="bg-amber-400/95 text-slate-950 border-0 shadow-xs font-semibold">
                          +{event.xpReward} XP
                        </Badge>
                      ) : null}
                      {event.nssHours ? (
                        <Badge className="bg-blue-600/95 text-white border-0 shadow-xs font-semibold">
                          {event.nssHours} NSS Hours
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-indigo-700 to-slate-900 px-6 py-8 sm:px-8 sm:py-10 text-white">
                    <div
                      className="pointer-events-none absolute inset-0 opacity-15"
                      style={{
                        backgroundImage:
                          "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.45) 0%, transparent 45%), radial-gradient(circle at 80% 80%, rgba(99,102,241,0.5) 0%, transparent 50%)",
                      }}
                    />
                    <div className="relative space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-white/20 text-white border-white/25 backdrop-blur-xs capitalize">
                          {event.status}
                        </Badge>
                        {event.xpReward ? (
                          <Badge className="bg-amber-400 text-slate-950 border-0 font-semibold">
                            +{event.xpReward} XP
                          </Badge>
                        ) : null}
                        {event.nssHours ? (
                          <Badge className="bg-sky-400/25 text-sky-100 border-sky-300/30">
                            {event.nssHours} NSS Hours
                          </Badge>
                        ) : null}
                      </div>
                      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                        {event.title}
                      </h1>
                      {(event.projectId?.title || event.projectId?.name) && (
                        <p className="text-xs sm:text-sm text-blue-100/90 font-medium">
                          NSS Project: {event.projectId?.title || event.projectId?.name}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <CardContent className="p-5 sm:p-7 space-y-6">
                  {event.posterUrl && (
                    <div className="space-y-1.5">
                      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                        {event.title}
                      </h1>
                      {(event.projectId?.title || event.projectId?.name) && (
                        <p className="text-sm font-medium text-blue-700">
                          Project: {event.projectId?.title || event.projectId?.name}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Quick Key Info Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                      <div className="rounded-lg bg-blue-100/80 p-2 text-blue-700 shrink-0">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Date
                        </p>
                        <p className="text-sm font-semibold text-slate-900">
                          {new Date(event.eventDate).toLocaleDateString("en-IN", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                    </div>

                    {(event.startTime || event.endTime) && (
                      <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                        <div className="rounded-lg bg-indigo-100/80 p-2 text-indigo-700 shrink-0">
                          <Clock className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Timing
                          </p>
                          <p className="text-sm font-semibold text-slate-900">
                            {event.startTime
                              ? new Date(event.startTime).toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : ""}
                            {event.endTime
                              ? ` – ${new Date(event.endTime).toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    )}

                    {event.location && (
                      <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:col-span-2">
                        <div className="rounded-lg bg-emerald-100/80 p-2 text-emerald-700 shrink-0">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Venue
                          </p>
                          <p className="text-sm font-semibold text-slate-900">{event.location}</p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                      <div className="rounded-lg bg-amber-100/80 p-2 text-amber-700 shrink-0">
                        <Users className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Registrations
                        </p>
                        <p className="text-sm font-semibold text-slate-900">
                          {event.currentParticipants || 0}
                          {event.maxParticipants ? ` / ${event.maxParticipants}` : ""} Registered
                        </p>
                      </div>
                    </div>

                    {event.coordinator && (
                      <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                        <div className="rounded-lg bg-purple-100/80 p-2 text-purple-700 shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Coordinator
                          </p>
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {event.coordinator}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Description */}
                  <div className="space-y-2 border-t border-slate-100 pt-5">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                      About This Event
                    </h2>
                    <p className="text-sm sm:text-[15px] text-slate-700 whitespace-pre-line leading-relaxed">
                      {event.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right: Sticky Registration / QR Pass */}
            <Card className="lg:col-span-5 lg:sticky lg:top-20 border-slate-200/90 shadow-md">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-blue-600" />
                  {passData ? "Your Event QR Pass" : "Register & Get QR Pass"}
                </CardTitle>
                <CardDescription>
                  {passData
                    ? "Show this QR code at the check-in desk on event day."
                    : isLoggedInVolunteer
                      ? "1-Click Volunteer RSVP using your NSS account."
                      : "Enter your details to receive your instant QR Pass via email."}
                </CardDescription>
              </CardHeader>

              <CardContent>
                {passData ? (
                  <div className="flex flex-col items-center text-center space-y-4">
                    <div className="p-3 bg-white border rounded-2xl shadow-xs">
                      <img src={passData.qrDataUrl} alt="Event QR Pass" className="w-52 h-52 object-contain" />
                    </div>
                    <div>
                      <p className="font-bold text-lg tracking-wider text-slate-900">{passData.ticketCode}</p>
                      <p className="text-xs text-slate-500">
                        {passData.participantName} • {passData.eventTitle}
                      </p>
                      {passData.participantEmail && (
                        <p className="text-[11px] text-emerald-700 mt-1">
                          Sent to: {passData.participantEmail}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col gap-2 w-full">
                      <Button onClick={downloadQR} className="w-full gap-2">
                        <Download className="w-4 h-4" />
                        Save QR Pass
                      </Button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `My GBU NSS Event Pass for ${passData.eventTitle}: ${passData.ticketCode}`,
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full"
                      >
                        <Button variant="outline" className="w-full text-emerald-700 border-emerald-200 hover:bg-emerald-50">
                          Share on WhatsApp
                        </Button>
                      </a>
                    </div>
                  </div>
                ) : event.status === "cancelled" || event.status === "completed" ? (
                  <p className="text-sm text-slate-500 text-center py-4">
                    Registration is closed for this event ({event.status}).
                  </p>
                ) : isLoggedInVolunteer ? (
                  <div className="space-y-4">
                    <div className="rounded-xl bg-slate-50 border p-3 text-sm">
                      <p className="font-medium text-slate-900">{user?.name}</p>
                      <p className="text-xs text-slate-500">{user?.email}</p>
                    </div>
                    <Button onClick={handleRegister} disabled={submitting} className="w-full">
                      {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                      Confirm RSVP &amp; Get QR Pass
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <Label>Full Name *</Label>
                      <Input
                        value={studentForm.name}
                        onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                        placeholder="e.g., Aarav Sharma"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label>Roll Number *</Label>
                        <Input
                          value={studentForm.rollNo}
                          onChange={(e) => setStudentForm({ ...studentForm, rollNo: e.target.value })}
                          placeholder="23/ICS/045"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Semester</Label>
                        <Input
                          value={studentForm.semester}
                          onChange={(e) => setStudentForm({ ...studentForm, semester: e.target.value })}
                          placeholder="4th Sem"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label>School / Department *</Label>
                      <Input
                        value={studentForm.school}
                        onChange={(e) => setStudentForm({ ...studentForm, school: e.target.value })}
                        placeholder="SoICT / SoE / SoM / SoBT"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label>Email *</Label>
                        <Input
                          type="email"
                          value={studentForm.email}
                          onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                          placeholder="student@gbu.ac.in"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Phone</Label>
                        <Input
                          value={studentForm.phone}
                          onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                          placeholder="10-digit mobile"
                        />
                      </div>
                    </div>
                    <Button onClick={handleRegister} disabled={submitting} className="w-full mt-2">
                      {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                      Generate QR Pass
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
