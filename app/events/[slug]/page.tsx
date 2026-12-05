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
  const isLoggedInVolunteer = Boolean(user?.id && user?.role !== "student")

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [event, setEvent] = useState<any | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [volunteerDutyRole, setVolunteerDutyRole] = useState<"participant" | "organizing_crew">("participant")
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
      if (isLoggedInVolunteer) {
        payload.volunteerDutyRole = volunteerDutyRole
      } else {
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
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            {/* Left: Event Details */}
            <Card className="lg:col-span-3">
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="capitalize">
                    {event.status}
                  </Badge>
                  {event.xpReward ? (
                    <Badge className="bg-amber-100 text-amber-800 border-amber-200">+{event.xpReward} XP</Badge>
                  ) : null}
                  {event.nssHours ? (
                    <Badge className="bg-blue-50 text-blue-700 border-blue-200">{event.nssHours} NSS Hours</Badge>
                  ) : null}
                </div>
                <CardTitle className="text-xl sm:text-2xl">{event.title}</CardTitle>
                {(event.projectId?.title || event.projectId?.name) && (
                  <CardDescription>
                    Project: {event.projectId?.title || event.projectId?.name}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{event.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t text-xs sm:text-sm text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>
                      {new Date(event.eventDate).toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  {(event.startTime || event.endTime) && (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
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
                      </span>
                    </div>
                  )}
                  {event.location && (
                    <div className="flex items-center gap-2 sm:col-span-2">
                      <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>{event.location}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>
                      {event.currentParticipants || 0}
                      {event.maxParticipants ? ` / ${event.maxParticipants}` : ""} Registered
                    </span>
                  </div>
                  {event.coordinator && (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Coordinator: {event.coordinator}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Right: Registration / QR Pass */}
            <Card className="lg:col-span-2">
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
                    <div className="space-y-1.5">
                      <Label>Participation Role</Label>
                      <Select
                        value={volunteerDutyRole}
                        onValueChange={(v) => setVolunteerDutyRole(v as "participant" | "organizing_crew")}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="participant">Participant</SelectItem>
                          <SelectItem value="organizing_crew">Organizing Crew</SelectItem>
                        </SelectContent>
                      </Select>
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
