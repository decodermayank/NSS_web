"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar, MapPin, Users, QrCode, Download, Loader2, Sparkles, Trophy, ArrowLeft, ExternalLink } from "lucide-react"
import { toast } from "sonner"
import QRCode from "qrcode"

export default function PublicEventsPage() {
  const { data: session } = useSession()
  const user = session?.user as any
  const isLoggedInVolunteer = Boolean(user?.id && user?.role !== "student")

  const [loading, setLoading] = useState(true)
  const [events, setEvents] = useState<any[]>([])
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null)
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

  const loadEvents = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/public/events")
      const data = await res.json()
      if (data.success) {
        const list = data.events || []
        setEvents(list)
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search)
          const targetId = params.get("eventId")
          if (targetId) {
            const match = list.find((e: any) => e._id === targetId)
            if (match) {
              setPassData(null)
              setSelectedEvent(match)
            }
          }
        }
      }
    } catch {
      toast.error("Failed to load campus events")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadEvents()
  }, [])

  const openRegister = async (ev: any) => {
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
        // Fallback to null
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
        eventTitle: data.eventTitle,
        participantName: data.participantName || user?.name || studentForm.name,
      })
      toast.success("Registration confirmed! Your QR Pass is ready.")
      await loadEvents()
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

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-white border-b sticky top-0 z-20 w-full">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Link href="/" className="text-slate-600 hover:text-slate-900 shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <img src="/nssLogo.png" alt="NSS GBU" className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0" />
            <div className="min-w-0">
              <h1 className="font-bold text-xs sm:text-base text-slate-900 truncate">
                GBU Campus Events
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">NSS GBU</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link href="/leaderboard">
              <Button variant="outline" size="sm" className="px-2 sm:px-3 gap-1.5 text-xs">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">Leaderboard</span>
              </Button>
            </Link>
            <Link href="/spotlight">
              <Button variant="outline" size="sm" className="px-2 sm:px-3 gap-1.5 text-xs">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span className="hidden sm:inline">Spotlight</span>
              </Button>
            </Link>
            {session ? (
              <Link href={user?.role === "admin" || user?.role === "sub-admin" ? "/admin" : "/dashboard"}>
                <Button size="sm" className="px-2.5 sm:px-3 text-xs">Portal</Button>
              </Link>
            ) : (
              <Link href="/login">
                <Button size="sm" className="px-2.5 sm:px-3 text-xs">Login</Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="w-full max-w-6xl mx-auto px-3 sm:px-4 py-5 sm:py-8 space-y-6">
        <div className="bg-gradient-to-r from-slate-900 to-indigo-900 text-white rounded-2xl p-5 sm:p-8 shadow-sm">
          <Badge className="bg-white/15 text-white border-white/20 mb-3">Open Campus Participation</Badge>
          <h2 className="text-2xl sm:text-3xl font-bold">Upcoming NSS & Campus Events</h2>
          <p className="text-sm sm:text-base text-slate-200 mt-1 max-w-2xl">
            {isLoggedInVolunteer
              ? "Welcome back, NSS Volunteer! Enjoy 1-click pre-filled RSVP and earn official Service Hours + Excellence Points."
              : "Any GBU student can register in 30 seconds to get an instant QR Event Pass and earn Campus XP!"}
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
          </div>
        ) : events.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center text-sm text-slate-500">
              No public campus events are open for registration right now. Check back soon!
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {events.map((ev) => (
              <Card key={ev._id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="capitalize text-xs">
                      {ev.category || "Campus Event"}
                    </Badge>
                    <Badge variant="outline" className="text-xs text-indigo-700 border-indigo-200 bg-indigo-50">
                      +{ev.xpReward || 20} XP
                    </Badge>
                  </div>
                  <CardTitle className="text-lg pt-2">{ev.title}</CardTitle>
                  <CardDescription className="text-xs line-clamp-2">{ev.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {new Date(ev.eventDate).toLocaleDateString()}
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {ev.location || "GBU Campus"}
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {ev.currentParticipants || 0}
                      {ev.maxParticipants ? ` / ${ev.maxParticipants}` : ""} registered
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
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
                        {isLoggedInVolunteer ? "1-Click Volunteer RSVP" : "Quick Register & Get QR Pass"}
                      </Button>
                    )}
                    <Link
                      href={`/events/${ev.slug || ev._id}`}
                      className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-blue-600 hover:underline py-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Event Public Page
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Dialog open={Boolean(selectedEvent)} onOpenChange={(o) => !o && setSelectedEvent(null)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{passData ? "Your Event QR Pass" : selectedEvent?.title}</DialogTitle>
            <DialogDescription>
              {passData
                ? "Show this QR code at the event check-in desk."
                : isLoggedInVolunteer
                  ? "Your NSS profile will be auto-filled."
                  : "Enter your student details for instant QR Pass."}
            </DialogDescription>
          </DialogHeader>

          {passData ? (
            <div className="flex flex-col items-center text-center space-y-4 py-3">
              <div className="p-3 bg-white border rounded-2xl shadow-xs">
                <img src={passData.qrDataUrl} alt="Event QR Pass" className="w-52 h-52 object-contain" />
              </div>
              <div>
                <p className="font-bold text-lg tracking-wider text-slate-900">{passData.ticketCode}</p>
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
                  <Button variant="outline" className="w-full text-emerald-700 border-emerald-200 hover:bg-emerald-50">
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
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelectedEvent(null)}>
                  Cancel
                </Button>
                <Button onClick={handleRegister} disabled={submitting}>
                  {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Confirm RSVP
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-3 py-2">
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
              <DialogFooter className="pt-2">
                <Button variant="outline" onClick={() => setSelectedEvent(null)}>
                  Cancel
                </Button>
                <Button onClick={handleRegister} disabled={submitting}>
                  {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Generate QR Pass
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
