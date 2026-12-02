"use client"

import { useState, useEffect } from "react"
import {
  Search,
  Save,
  Loader2,
  AlertCircle,
  Calendar,
  Clock,
  User,
  CheckCircle2,
  X,
  History,
} from "lucide-react"
import ProtectedRoute from "@/components/auth/ProtectedRoute"
import AdminHeader from "@/components/admin/AdminHeader"
import { useToast } from "@/hooks/use-toast"

interface RecentEntry {
  volunteerName: string
  volunteerEmail: string
  eventTitle: string
  hours: string
  markedAt: string
}

export default function ManualAttendancePage() {
  const { toast } = useToast()
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const [selectedVolunteer, setSelectedVolunteer] = useState<any>(null)
  const [recentEvents, setRecentEvents] = useState<any[]>([])
  const [selectedEventId, setSelectedEventId] = useState("")
  const [eventsLoading, setEventsLoading] = useState(true)

  const [hours, setHours] = useState("")
  const [description, setDescription] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [sessionEntries, setSessionEntries] = useState<RecentEntry[]>([])

  useEffect(() => {
    fetchEvents()
  }, [])

  const fetchEvents = async () => {
    setEventsLoading(true)
    try {
      const res = await fetch("/api/admin/events?limit=100")
      if (!res.ok) throw new Error("Failed to fetch events")
      const data = await res.json()
      if (data.events) {
        setRecentEvents(data.events)
      }
    } catch (error) {
      console.error("Error fetching events:", error)
      setMessage({ type: "error", text: "Could not load events list. Please refresh." })
    } finally {
      setEventsLoading(false)
    }
  }

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (searchQuery.length >= 2) {
        handleSearch()
      } else {
        setSearchResults([])
      }
    }, 350)

    return () => clearTimeout(delayDebounceFn)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery])

  const handleSearch = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/users/search-volunteers?q=${encodeURIComponent(searchQuery)}`)
      const data = await res.json()
      if (data.success) {
        setSearchResults(data.volunteers || [])
      }
    } catch (error) {
      console.error("Search error:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleVolunteerSelect = (volunteer: any) => {
    setSelectedVolunteer(volunteer)
    setSearchQuery("")
    setSearchResults([])
  }

  const handleEventChange = (eventId: string) => {
    setSelectedEventId(eventId)
    const ev = recentEvents.find((e) => e._id === eventId)
    if (ev?.nssHours && !hours) {
      setHours(String(ev.nssHours))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedVolunteer || !selectedEventId || !hours) {
      setMessage({ type: "error", text: "Please select volunteer, event, and enter hours" })
      return
    }

    setSubmitting(true)
    setMessage(null)

    try {
      const res = await fetch("/api/admin/attendance/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          volunteerId: selectedVolunteer._id,
          eventId: selectedEventId,
          hours: parseFloat(hours),
          workDescription: description,
        }),
      })

      const data = await res.json()
      if (data.success) {
        const ev = recentEvents.find((item) => item._id === selectedEventId)
        setSessionEntries((prev) => [
          {
            volunteerName: selectedVolunteer.name,
            volunteerEmail: selectedVolunteer.email,
            eventTitle: ev?.title || "Event",
            hours,
            markedAt: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
          },
          ...prev.slice(0, 9),
        ])
        toast({
          title: "Attendance marked",
          description: `${selectedVolunteer.name} credited with ${hours}h.`,
        })
        setMessage({ type: "success", text: `Attendance marked successfully for ${selectedVolunteer.name}.` })
        setSelectedVolunteer(null)
        setHours("")
        setDescription("")
      } else {
        setMessage({ type: "error", text: data.message || "Failed to mark attendance" })
      }
    } catch (error) {
      console.error("Submit error:", error)
      setMessage({ type: "error", text: "Failed to submit attendance" })
    } finally {
      setSubmitting(false)
    }
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "N/A"
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  }

  return (
    <ProtectedRoute requiredRole="sub-admin" requiredPermission="events.manage">
      <AdminHeader
        title="Manual Attendance"
        subtitle="Credit attendance and NSS hours for volunteers in past or offline events"
      />

      <div className="p-3 sm:p-5 md:p-6 max-w-5xl mx-auto space-y-4 sm:space-y-6 admin-fade-in">
        {message && (
          <div
            className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 text-sm ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {message.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
              )}
              <p className="font-medium">{message.text}</p>
            </div>
            <button onClick={() => setMessage(null)} className="p-1 rounded-lg hover:bg-black/5">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Step 1: Volunteer Selection */}
          <div className="admin-card flex flex-col">
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-border/70">
              <span className="w-6 h-6 rounded-lg bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <User className="w-4 h-4 text-primary" />
                Select Volunteer
              </h3>
            </div>

            {!selectedVolunteer ? (
              <div className="space-y-3 flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search by name, email, or enrollment ID..."
                    className="w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary bg-background outline-none transition-all"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {loading && (
                  <div className="text-center py-6">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto text-primary" />
                    <p className="text-xs text-muted-foreground mt-1.5">Searching volunteers...</p>
                  </div>
                )}

                {!loading && searchResults.length > 0 && (
                  <div className="border border-border rounded-xl divide-y divide-border max-h-64 overflow-y-auto">
                    {searchResults.map((vol) => (
                      <button
                        key={vol._id}
                        type="button"
                        onClick={() => handleVolunteerSelect(vol)}
                        className="w-full text-left px-3.5 py-3 hover:bg-muted/50 transition-colors flex items-center gap-3"
                      >
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                          {vol.name?.charAt(0)?.toUpperCase() || "V"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-sm text-foreground block truncate">{vol.name}</span>
                          <span className="text-xs text-muted-foreground block truncate">{vol.email}</span>
                          {vol.application?.institutionalIdCard && (
                            <span className="text-[11px] text-primary font-medium">
                              ID: {vol.application.institutionalIdCard}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {!loading && searchQuery.length >= 2 && searchResults.length === 0 && (
                  <p className="text-center text-muted-foreground text-sm py-6">No volunteers found matching &ldquo;{searchQuery}&rdquo;</p>
                )}

                {!loading && searchQuery.length < 2 && (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    Type at least 2 characters to search active volunteers.
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 relative">
                <button
                  type="button"
                  onClick={() => setSelectedVolunteer(null)}
                  className="absolute top-3 right-3 px-2.5 py-1 text-xs font-medium bg-background border border-border rounded-lg text-muted-foreground hover:text-foreground transition-colors"
                >
                  Change
                </button>
                <div className="flex items-center gap-3 mb-3 pr-16">
                  <div className="w-11 h-11 rounded-full bg-primary/15 flex items-center justify-center text-primary font-bold text-base shrink-0">
                    {selectedVolunteer.name?.charAt(0)?.toUpperCase() || "V"}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-foreground truncate">{selectedVolunteer.name}</h4>
                    <p className="text-xs text-muted-foreground truncate">{selectedVolunteer.email}</p>
                  </div>
                </div>
                {selectedVolunteer.application && (
                  <div className="text-xs grid grid-cols-2 gap-2 pt-3 border-t border-primary/15 text-slate-600">
                    <span>
                      Unit: <strong className="text-foreground">{selectedVolunteer.application.unitNo || "N/A"}</strong>
                    </span>
                    <span>
                      ID: <strong className="text-foreground">{selectedVolunteer.application.institutionalIdCard || "N/A"}</strong>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Step 2: Event & Hours */}
          <div className="admin-card">
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-border/70">
              <span className="w-6 h-6 rounded-lg bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary" />
                Event &amp; Hours Details
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs sm:text-sm font-medium mb-1.5 block">Select Event *</label>
                <select
                  value={selectedEventId}
                  onChange={(e) => handleEventChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                  required
                  disabled={eventsLoading}
                >
                  <option value="">{eventsLoading ? "Loading events..." : "-- Choose Event --"}</option>
                  {recentEvents.map((event) => (
                    <option key={event._id} value={event._id}>
                      {formatDate(event.eventDate)} - {event.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs sm:text-sm font-medium mb-1.5 block">Hours Worked *</label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="e.g. 4.0"
                    className="w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary bg-background outline-none"
                    required
                  />
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-[11px] text-muted-foreground mr-1">Quick set:</span>
                  {["2", "4", "6", "8"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setHours(preset)}
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-medium border transition-colors ${
                        hours === preset
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-muted/40 hover:bg-muted text-muted-foreground border-border"
                      }`}
                    >
                      {preset}h
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs sm:text-sm font-medium mb-1.5 block">Work Description / Note (Optional)</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Reason for manual entry..."
                  className="w-full px-3.5 py-2.5 text-sm border border-border rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary bg-background min-h-[84px] outline-none"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting || !selectedVolunteer || !selectedEventId || !hours}
                  className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground py-2.5 px-4 rounded-xl font-semibold text-sm hover:bg-primary/90 transition-all shadow-xs active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Mark Attendance
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Session Log */}
        {sessionEntries.length > 0 && (
          <div className="admin-card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                Marked This Session ({sessionEntries.length})
              </h3>
            </div>
            <div className="divide-y divide-border/60">
              {sessionEntries.map((entry, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">{entry.volunteerName}</p>
                    <p className="text-xs text-muted-foreground truncate">{entry.eventTitle}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      +{entry.hours}h
                    </span>
                    <span className="text-xs text-muted-foreground">{entry.markedAt}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  )
}
