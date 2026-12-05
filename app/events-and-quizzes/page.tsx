"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import QRCode from "qrcode"
import { toast } from "sonner"
import PublicNavbar from "@/components/public-navbar"
import Footer from "@/components/footer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Calendar,
  Clock,
  Download,
  ExternalLink,
  HelpCircle,
  Loader2,
  MapPin,
  QrCode,
  Search,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react"

type PublicEvent = {
  _id: string
  title: string
  slug?: string
  description: string
  eventDate: string
  location?: string
  category?: string
  xpReward?: number
  status: string
  currentParticipants?: number
  maxParticipants?: number
  myRegistration?: {
    registrationStatus?: string
    ticketCode?: string
    studentDetails?: {
      name?: string
    }
  } | null
}

type PublicQuiz = {
  id: string
  title: string
  slug: string
  description: string
  durationMins: number
  startTime: string
  endTime: string
  status: "active" | "completed"
  questionCount: number
  submittedCount: number
}

type FilterTab = "all" | "events" | "quizzes"

export default function PublicEventsAndQuizzesPage() {
  const { data: session } = useSession()
  const user = session?.user as any
  const isLoggedInVolunteer = Boolean(user?.id && user?.role !== "student")

  const [loading, setLoading] = useState(true)
  const [events, setEvents] = useState<PublicEvent[]>([])
  const [quizzes, setQuizzes] = useState<PublicQuiz[]>([])
  const [activeTab, setActiveTab] = useState<FilterTab>("all")
  const [searchQuery, setSearchQuery] = useState("")

  // Inline event registration & QR pass state (no page redirect required)
  const [selectedEvent, setSelectedEvent] = useState<PublicEvent | null>(null)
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
  } | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [eventsRes, quizzesRes] = await Promise.allSettled([
        fetch("/api/public/events").then((r) => r.json()),
        fetch("/api/quizzes").then((r) => r.json()),
      ])

      if (eventsRes.status === "fulfilled" && eventsRes.value?.success) {
        setEvents(eventsRes.value.events || [])
      }
      if (quizzesRes.status === "fulfilled" && quizzesRes.value?.success) {
        setQuizzes(quizzesRes.value.data || [])
      }
    } catch {
      toast.error("Failed to load events and quizzes")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openRegister = async (ev: PublicEvent) => {
    setSelectedEvent(ev)
    if (ev?.myRegistration?.registrationStatus === "registered" && ev?.myRegistration?.ticketCode) {
      try {
        const qrDataUrl = await QRCode.toDataURL(ev.myRegistration.ticketCode, { width: 320, margin: 2 })
        setPassData({
          ticketCode: ev.myRegistration.ticketCode,
          qrDataUrl,
          eventTitle: ev.title,
          participantName: user?.name || ev.myRegistration?.studentDetails?.name,
        })
        return
      } catch {
        // Fallback to registration form
      }
    }
    setPassData(null)
  }

  const handleRegister = async () => {
    if (!selectedEvent) return
    setSubmitting(true)
    try {
      const payload: any = { eventId: selectedEvent._id }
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
        eventTitle: data.eventTitle || selectedEvent.title,
        participantName: data.participantName || user?.name || studentForm.name,
      })
      toast.success("Registration confirmed! Your QR Pass is ready.")
      await loadData()
    } catch {
      toast.error("Network error during registration")
    } finally {
      setSubmitting(false)
    }
  }

  const downloadQR = () => {
    if (!passData) return
    const link = document.createElement("a")
    link.href = passData.qrDataUrl
    link.download = `${passData.ticketCode}.png`
    link.click()
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredEvents = useMemo(() => {
    if (!normalizedQuery) return events
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(normalizedQuery) ||
        (ev.description || "").toLowerCase().includes(normalizedQuery) ||
        (ev.location || "").toLowerCase().includes(normalizedQuery) ||
        (ev.category || "").toLowerCase().includes(normalizedQuery),
    )
  }, [events, normalizedQuery])

  const filteredQuizzes = useMemo(() => {
    if (!normalizedQuery) return quizzes
    return quizzes.filter(
      (q) =>
        q.title.toLowerCase().includes(normalizedQuery) ||
        (q.description || "").toLowerCase().includes(normalizedQuery),
    )
  }, [quizzes, normalizedQuery])

  const liveQuizCount = useMemo(() => {
    const now = Date.now()
    return quizzes.filter(
      (q) =>
        q.status === "active" &&
        now >= new Date(q.startTime).getTime() &&
        now <= new Date(q.endTime).getTime(),
    ).length
  }, [quizzes])

  const showEvents = activeTab === "all" || activeTab === "events"
  const showQuizzes = activeTab === "all" || activeTab === "quizzes"

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-slate-50/70 via-white to-slate-50/70 dark:from-background dark:via-background dark:to-muted/20 text-foreground">
      <PublicNavbar />

      {/* Clean Light Institutional Hero matching website theme */}
      <section className="relative overflow-hidden py-10 sm:py-14 px-4 bg-gradient-to-b from-blue-50/70 via-white to-slate-50/50 dark:from-blue-950/20 dark:via-background dark:to-background border-b border-slate-200/80 dark:border-border/60">
        <div className="absolute inset-0 opacity-30 bg-[radial-gradient(#94a3b8_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
        <div className="absolute -top-20 -left-20 w-72 h-72 bg-blue-500/10 blur-[90px] rounded-full pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-72 h-72 bg-amber-500/10 blur-[90px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span>Open Campus Access • No Login Required</span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              NSS <span className="text-primary">Events &amp; Quizzes</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {isLoggedInVolunteer
                ? "Welcome back! Enjoy 1-click event RSVP, instant QR passes, and live NSS quizzes."
                : "Register for upcoming campus events in seconds to get your instant QR Pass, or attempt open NSS quizzes and explore live leaderboards without logging in."}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link href="/leaderboard">
                <Button variant="outline" size="sm" className="gap-1.5 bg-white dark:bg-card">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  Campus Leaderboard
                </Button>
              </Link>
              <Link href="/spotlight">
                <Button variant="outline" size="sm" className="gap-1.5 bg-white dark:bg-card">
                  <Sparkles className="w-4 h-4 text-primary" />
                  Monthly Spotlight
                </Button>
              </Link>
            </div>
          </div>

          {/* Summary Stat Pills */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 shrink-0">
            <div className="rounded-2xl bg-white dark:bg-card border border-slate-200/90 dark:border-border p-4 sm:p-5 text-center min-w-[140px] shadow-xs">
              <div className="text-2xl sm:text-3xl font-extrabold text-primary">{events.length}</div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">
                Open Events
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-card border border-slate-200/90 dark:border-border p-4 sm:p-5 text-center min-w-[140px] shadow-xs">
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                {quizzes.length}
              </div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">
                Quizzes {liveQuizCount > 0 ? `(${liveQuizCount} Live)` : ""}
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Controls: Filter Tabs & Search */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-xl bg-white dark:bg-card border border-slate-200 dark:border-border shadow-2xs self-start">
            {(
              [
                { key: "all", label: `All (${events.length + quizzes.length})` },
                { key: "events", label: `Events (${events.length})` },
                { key: "quizzes", label: `Quizzes (${quizzes.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                  activeTab === tab.key
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events or quizzes..."
              className="pl-9 pr-9 bg-white dark:bg-card"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-primary" />
            <p className="text-sm font-medium">Loading public events and quizzes...</p>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Events Section */}
            {showEvents && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-primary" />
                      Upcoming &amp; Ongoing Events
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                      Register directly below to get your instant QR Pass without leaving this page.
                    </p>
                  </div>
                </div>

                {filteredEvents.length === 0 ? (
                  <Card className="border-slate-200/90 dark:border-border bg-white dark:bg-card">
                    <CardContent className="py-12 text-center space-y-3">
                      <p className="text-sm text-slate-500">
                        {normalizedQuery
                          ? "No events match your search."
                          : "No public events are open right now. Check back soon!"}
                      </p>
                      {normalizedQuery && (
                        <Button variant="outline" size="sm" onClick={() => setSearchQuery("")}>
                          Clear Search
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {filteredEvents.map((ev) => (
                      <Card
                        key={ev._id}
                        className="relative overflow-hidden flex flex-col justify-between hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 bg-white dark:bg-card border-slate-200/90 dark:border-border"
                      >
                        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 to-indigo-600" />
                        <CardHeader className="pb-3 pt-5">
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant="secondary" className="capitalize text-xs">
                              {ev.category || "Campus Event"}
                            </Badge>
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className="capitalize text-[11px] border-emerald-200 bg-emerald-50 text-emerald-700"
                              >
                                {ev.status}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="text-[11px] text-primary border-blue-200 bg-blue-50"
                              >
                                +{ev.xpReward || 20} XP
                              </Badge>
                            </div>
                          </div>
                          <CardTitle className="text-lg pt-2 line-clamp-1">{ev.title}</CardTitle>
                          <CardDescription className="text-xs line-clamp-2">
                            {ev.description}
                          </CardDescription>
                        </CardHeader>

                        <CardContent className="space-y-4">
                          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                              <span>
                                {new Date(ev.eventDate).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                              <span className="truncate">{ev.location || "GBU Campus"}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Users className="w-3.5 h-3.5 text-primary shrink-0" />
                              <span>
                                {ev.currentParticipants || 0}
                                {ev.maxParticipants ? ` / ${ev.maxParticipants}` : ""} registered
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-col gap-2 pt-3 border-t border-slate-100 dark:border-border">
                            {ev.myRegistration?.ticketCode ? (
                              <Button
                                variant="outline"
                                className="w-full gap-2 border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                onClick={() => openRegister(ev)}
                              >
                                <QrCode className="w-4 h-4" />
                                View My QR Pass ({ev.myRegistration.ticketCode})
                              </Button>
                            ) : (
                              <Button className="w-full gap-2" onClick={() => openRegister(ev)}>
                                <QrCode className="w-4 h-4" />
                                {isLoggedInVolunteer
                                  ? "1-Click Volunteer RSVP"
                                  : "Quick Register & Get QR Pass"}
                              </Button>
                            )}
                            <Link
                              href={`/events/${ev.slug || ev._id}`}
                              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-primary hover:underline py-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              View Full Event Details
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Quizzes Section */}
            {showQuizzes && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <HelpCircle className="w-5 h-5 text-primary" />
                      NSS Quizzes &amp; Assessments
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                      Participate in live quizzes, check standings, and earn verifiable certificates.
                    </p>
                  </div>
                </div>

                {filteredQuizzes.length === 0 ? (
                  <Card className="border-slate-200/90 dark:border-border bg-white dark:bg-card">
                    <CardContent className="py-12 text-center space-y-3">
                      <p className="text-sm text-slate-500">
                        {normalizedQuery
                          ? "No quizzes match your search."
                          : "No active or completed quizzes available right now."}
                      </p>
                      {normalizedQuery && (
                        <Button variant="outline" size="sm" onClick={() => setSearchQuery("")}>
                          Clear Search
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {filteredQuizzes.map((q) => {
                      const now = Date.now()
                      const isOpen =
                        q.status === "active" &&
                        now >= new Date(q.startTime).getTime() &&
                        now <= new Date(q.endTime).getTime()

                      return (
                        <Card
                          key={q.id}
                          className="relative overflow-hidden flex flex-col justify-between hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 bg-white dark:bg-card border-slate-200/90 dark:border-border"
                        >
                          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-orange-500" />
                          <CardHeader className="pb-3 pt-5">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full ${
                                  isOpen
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {isOpen ? "Live Now" : q.status}
                              </span>
                              <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-primary" /> {q.durationMins} mins
                              </span>
                            </div>
                            <CardTitle className="text-lg pt-2 line-clamp-1">{q.title}</CardTitle>
                            <CardDescription className="text-xs line-clamp-2">
                              {q.description ||
                                "Test your knowledge and earn a verified NSS certificate."}
                            </CardDescription>
                          </CardHeader>

                          <CardContent className="space-y-4">
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                              <span>{q.questionCount} Questions</span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3.5 h-3.5 text-primary" /> {q.submittedCount}{" "}
                                Participants
                              </span>
                            </div>

                            <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-border">
                              {isOpen && (
                                <Link href={`/quiz/${q.slug}`} className="flex-1">
                                  <Button className="w-full gap-1.5 text-xs">
                                    Take Quiz <ExternalLink className="w-3.5 h-3.5" />
                                  </Button>
                                </Link>
                              )}
                              <Link
                                href={`/quiz/${q.slug}/result`}
                                className={isOpen ? "" : "flex-1"}
                              >
                                <Button variant="outline" className="w-full gap-1.5 text-xs">
                                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                                  Leaderboard
                                </Button>
                              </Link>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      {/* Inline Event Registration & QR Pass Dialog */}
      <Dialog open={Boolean(selectedEvent)} onOpenChange={(o) => !o && setSelectedEvent(null)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{passData ? "Your Event QR Pass" : selectedEvent?.title}</DialogTitle>
            <DialogDescription>
              {passData
                ? "Show this QR code at the event check-in desk."
                : isLoggedInVolunteer
                  ? "Your NSS profile will be auto-filled."
                  : "Enter your student details for an instant QR Pass."}
            </DialogDescription>
          </DialogHeader>

          {passData ? (
            <div className="flex flex-col items-center text-center space-y-4 py-3">
              <div className="p-3 bg-white border rounded-2xl shadow-xs">
                <img src={passData.qrDataUrl} alt="Event QR Pass" className="w-52 h-52 object-contain" />
              </div>
              <div>
                <p className="font-bold text-lg tracking-wider text-slate-900 dark:text-white">
                  {passData.ticketCode}
                </p>
                <p className="text-xs text-slate-500">
                  {passData.participantName} • {passData.eventTitle}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 w-full">
                <Button onClick={downloadQR} className="flex-1 gap-2">
                  <Download className="w-4 h-4" />
                  Save QR Pass
                </Button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `My GBU NSS Event Pass for ${passData.eventTitle}: ${passData.ticketCode}`,
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1"
                >
                  <Button
                    variant="outline"
                    className="w-full text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  >
                    Share on WhatsApp
                  </Button>
                </a>
                <Button variant="ghost" onClick={() => setSelectedEvent(null)}>
                  Done
                </Button>
              </div>
            </div>
          ) : isLoggedInVolunteer ? (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Select Your Event Duty Role</Label>
                <Select
                  value={volunteerDutyRole}
                  onValueChange={(v) => setVolunteerDutyRole(v as "participant" | "organizing_crew")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="participant">Participant (Attending)</SelectItem>
                    <SelectItem value="organizing_crew">Organizing Crew / Volunteer Duty</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelectedEvent(null)}>
                  Cancel
                </Button>
                <Button onClick={handleRegister} disabled={submitting}>
                  {submitting ? "Confirming..." : "Confirm RSVP"}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-3 py-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Full Name *</Label>
                  <Input
                    value={studentForm.name}
                    onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                    placeholder="e.g. Aarav Sharma"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Roll Number *</Label>
                  <Input
                    value={studentForm.rollNo}
                    onChange={(e) => setStudentForm({ ...studentForm, rollNo: e.target.value })}
                    placeholder="e.g. 235UCS042"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">School / Department *</Label>
                  <Input
                    value={studentForm.school}
                    onChange={(e) => setStudentForm({ ...studentForm, school: e.target.value })}
                    placeholder="e.g. SOICT"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Semester / Year</Label>
                  <Input
                    value={studentForm.semester}
                    onChange={(e) => setStudentForm({ ...studentForm, semester: e.target.value })}
                    placeholder="e.g. 4th Sem"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Phone Number *</Label>
                  <Input
                    value={studentForm.phone}
                    onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                    placeholder="10-digit mobile"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Email *</Label>
                  <Input
                    type="email"
                    value={studentForm.email}
                    onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                    placeholder="student@gbu.ac.in"
                  />
                </div>
              </div>
              <DialogFooter className="pt-2">
                <Button variant="outline" onClick={() => setSelectedEvent(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleRegister}
                  disabled={
                    submitting ||
                    !studentForm.name ||
                    !studentForm.rollNo ||
                    !studentForm.school ||
                    !studentForm.phone ||
                    !studentForm.email
                  }
                >
                  {submitting ? "Generating Pass..." : "Register & Get QR Pass"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  )
}
