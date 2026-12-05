"use client"

import { useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import {
  Calendar,
  Plus,
  Edit,
  Trash2,
  Loader2,
  X,
  Save,
  Clock,
  MapPin,
  XCircle,
  Users,
  Search,
  CheckCircle2,
  Play,
  Navigation,
} from "lucide-react"
import ProtectedRoute from "@/components/auth/ProtectedRoute"
import AdminHeader from "@/components/admin/AdminHeader"
import { useToast } from "@/hooks/use-toast"

const emptyForm = {
  title: "",
  description: "",
  projectId: "",
  unitNo: "",
  meetingDate: "",
  location: "",
  startTime: "",
  endTime: "",
  locationLat: "",
  locationLng: "",
}

export default function MeetingsPage() {
  const { toast } = useToast()
  const [meetings, setMeetings] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [selectedMeeting, setSelectedMeeting] = useState<any>(null)
  const [cancelReason, setCancelReason] = useState("")
  const [editingMeeting, setEditingMeeting] = useState<any>(null)
  const [formData, setFormData] = useState(emptyForm)
  const [projects, setProjects] = useState<any[]>([])
  const [error, setError] = useState<string | null>(null)
  const [units, setUnits] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "upcoming" | "ongoing" | "completed" | "cancelled">("all")

  useEffect(() => {
    fetchData()
    fetchUnits()
  }, [])

  const fetchUnits = async () => {
    try {
      const res = await fetch("/api/admin/users")
      const data = await res.json()
      if (data.success && data.users) {
        const allUnits = new Set<string>()
        data.users.forEach((user: any) => {
          if (user.assignedUnits && Array.isArray(user.assignedUnits)) {
            user.assignedUnits.forEach((unit: string) => allUnits.add(unit))
          }
        })
        setUnits(Array.from(allUnits).sort())
      }
    } catch (error) {
      console.error("Error fetching units:", error)
    }
  }

  const fetchData = async () => {
    try {
      setLoading(true)
      const [projectsRes, meetingsRes] = await Promise.all([
        fetch("/api/admin/projects"),
        fetch("/api/admin/meetings"),
      ])
      const projectsData = await projectsRes.json()
      if (projectsData.success) {
        setProjects(projectsData.projects || [])
      }
      const meetingsData = await meetingsRes.json()
      if (meetingsData.success) {
        setMeetings(meetingsData.meetings || [])
      }
    } catch (error) {
      console.error("Error fetching data:", error)
      setError("Failed to fetch data")
    } finally {
      setLoading(false)
    }
  }

  const stats = useMemo(() => {
    return {
      total: meetings.length,
      upcoming: meetings.filter((m) => m.status === "upcoming").length,
      ongoing: meetings.filter((m) => m.status === "ongoing").length,
      completed: meetings.filter((m) => m.status === "completed").length,
    }
  }, [meetings])

  const filteredMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return meetings.filter((m) => {
      const matchesStatus = statusFilter === "all" || m.status === statusFilter
      if (!matchesStatus) return false
      if (!q) return true
      return (
        m.title?.toLowerCase().includes(q) ||
        m.description?.toLowerCase().includes(q) ||
        m.projectName?.toLowerCase().includes(q) ||
        m.unitNo?.toLowerCase().includes(q) ||
        m.location?.toLowerCase().includes(q)
      )
    })
  }, [meetings, searchQuery, statusFilter])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      if (!formData.title || !formData.meetingDate) {
        setError("Please fill all required fields")
        setSubmitting(false)
        return
      }

      const meetingData: any = {
        title: formData.title,
        description: formData.description || undefined,
        projectId: formData.projectId || undefined,
        unitNo: formData.unitNo || undefined,
        meetingDate: formData.meetingDate,
        location: formData.location || undefined,
        startTime: formData.startTime ? new Date(formData.startTime).toISOString() : undefined,
        endTime: formData.endTime ? new Date(formData.endTime).toISOString() : undefined,
      }

      if (formData.locationLat && formData.locationLng) {
        meetingData.locationCoordinates = {
          latitude: parseFloat(formData.locationLat),
          longitude: parseFloat(formData.locationLng),
        }
      }

      const response = editingMeeting
        ? await fetch("/api/admin/meetings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              meetingId: editingMeeting._id,
              ...meetingData,
            }),
          })
        : await fetch("/api/admin/meetings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(meetingData),
          })

      const data = await response.json()

      if (data.success) {
        toast({
          title: editingMeeting ? "Meeting updated" : "Meeting scheduled",
          description: `"${formData.title}" has been saved.`,
        })
        setShowModal(false)
        setEditingMeeting(null)
        setFormData(emptyForm)
        fetchData()
      } else {
        setError(data.message || "Failed to save meeting")
      }
    } catch (error) {
      console.error("Error saving meeting:", error)
      setError("Failed to save meeting. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const toLocalISOString = (dateString: string) => {
    const date = new Date(dateString)
    const offset = date.getTimezoneOffset() * 60000
    return new Date(date.getTime() - offset).toISOString().slice(0, 16)
  }

  const handleEdit = (meeting: any) => {
    setEditingMeeting(meeting)
    setFormData({
      title: meeting.title,
      description: meeting.description || "",
      projectId: meeting.projectId?._id || meeting.projectId || "",
      unitNo: meeting.unitNo || "",
      meetingDate: meeting.meetingDate ? new Date(meeting.meetingDate).toISOString().split("T")[0] : "",
      location: meeting.location || "",
      locationLat: meeting.locationCoordinates?.latitude?.toString() || "",
      locationLng: meeting.locationCoordinates?.longitude?.toString() || "",
      startTime: meeting.startTime ? toLocalISOString(meeting.startTime) : "",
      endTime: meeting.endTime ? toLocalISOString(meeting.endTime) : "",
    })
    setError(null)
    setShowModal(true)
  }

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return

    try {
      const res = await fetch(`/api/admin/meetings?id=${id}`, {
        method: "DELETE",
      })

      const data = await res.json()
      if (data.success) {
        toast({ title: "Meeting deleted", description: `"${title}" has been removed.` })
        fetchData()
      } else {
        toast({ title: "Error", description: data.message || "Failed to delete meeting", variant: "destructive" })
      }
    } catch (error) {
      console.error("Error deleting meeting:", error)
      toast({ title: "Error", description: "Failed to delete meeting", variant: "destructive" })
    }
  }

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast({ title: "Unsupported", description: "Geolocation is not supported by your browser.", variant: "destructive" })
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData((prev) => ({
          ...prev,
          locationLat: position.coords.latitude.toString(),
          locationLng: position.coords.longitude.toString(),
        }))
        toast({ title: "Location captured", description: "Coordinates filled from your current position." })
      },
      (geoError) => {
        toast({ title: "Location error", description: geoError.message, variant: "destructive" })
      }
    )
  }

  const handleCancel = async () => {
    if (!cancelReason.trim()) {
      setError("Please provide a reason for cancellation")
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const res = await fetch("/api/admin/meetings/cancel", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingId: selectedMeeting._id,
          cancelReason: cancelReason.trim(),
        }),
      })

      const data = await res.json()
      if (data.success) {
        toast({ title: "Meeting cancelled", description: `"${selectedMeeting.title}" has been cancelled.` })
        setShowCancelModal(false)
        setSelectedMeeting(null)
        setCancelReason("")
        fetchData()
      } else {
        setError(data.message || "Failed to cancel meeting")
      }
    } catch (error) {
      console.error("Error cancelling meeting:", error)
      setError("Failed to cancel meeting. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const openCancelModal = (meeting: any) => {
    if (meeting.status === "cancelled") {
      toast({ title: "Already cancelled", description: "This meeting is already cancelled." })
      return
    }
    setSelectedMeeting(meeting)
    setCancelReason("")
    setError(null)
    setShowCancelModal(true)
  }

  const getStatusBadge = (status: string) => {
    const map: Record<string, { label: string; classes: string; dot: string }> = {
      upcoming: { label: "Upcoming", classes: "bg-sky-50 text-sky-700 border-sky-200/80", dot: "bg-sky-500" },
      ongoing: { label: "Ongoing", classes: "bg-amber-50 text-amber-700 border-amber-200/80", dot: "bg-amber-500" },
      completed: { label: "Completed", classes: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
      cancelled: { label: "Cancelled", classes: "bg-rose-50 text-rose-700 border-rose-200/80", dot: "bg-rose-500" },
    }
    const cfg = map[status] || map.upcoming
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.classes}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
        {cfg.label}
      </span>
    )
  }

  return (
    <ProtectedRoute requiredRole="sub-admin" requiredPermission="events.view">
      <AdminHeader
        title="Meetings"
        subtitle="Schedule NSS unit meetings, configure geo-fencing, and track attendance"
        action={
          <button
            onClick={() => {
              setEditingMeeting(null)
              setFormData(emptyForm)
              setError(null)
              setShowModal(true)
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-primary-foreground text-xs sm:text-sm font-semibold rounded-xl hover:bg-primary/90 transition-all shadow-xs active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Meeting</span>
            <span className="sm:hidden">Add</span>
          </button>
        }
      />

      <div className="p-3 sm:p-5 md:p-6 space-y-4 sm:space-y-6 admin-fade-in">
        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div
            onClick={() => setStatusFilter("all")}
            className={`admin-stat-card group cursor-pointer ${statusFilter === "all" ? "ring-2 ring-primary" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Total Meetings
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">{stats.total}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Calendar className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() => setStatusFilter("upcoming")}
            className={`admin-stat-card group cursor-pointer ${statusFilter === "upcoming" ? "ring-2 ring-sky-400" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Upcoming
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">{stats.upcoming}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Clock className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() => setStatusFilter("ongoing")}
            className={`admin-stat-card group cursor-pointer ${statusFilter === "ongoing" ? "ring-2 ring-amber-400" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Ongoing
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">{stats.ongoing}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Play className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() => setStatusFilter("completed")}
            className={`admin-stat-card group cursor-pointer ${statusFilter === "completed" ? "ring-2 ring-emerald-400" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Completed
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">{stats.completed}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between bg-card border border-border rounded-2xl p-2.5 sm:p-3 shadow-xs">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search meetings by title, project, unit, or location..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {(
              [
                { id: "all", label: "All" },
                { id: "upcoming", label: "Upcoming" },
                { id: "ongoing", label: "Ongoing" },
                { id: "completed", label: "Completed" },
                { id: "cancelled", label: "Cancelled" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
                  statusFilter === tab.id
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                    : "bg-muted/40 hover:bg-muted text-muted-foreground border border-border"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Meetings Content */}
        {loading ? (
          <div className="admin-card space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-3 border-b border-border/60 last:border-0">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-52 bg-slate-200/70 animate-pulse rounded" />
                  <div className="h-3 w-72 bg-slate-100 animate-pulse rounded" />
                </div>
                <div className="h-6 w-20 bg-slate-200/70 animate-pulse rounded-full" />
              </div>
            ))}
          </div>
        ) : filteredMeetings.length === 0 ? (
          <div className="admin-card py-14 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Calendar className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold text-foreground mb-1">No Meetings Found</h3>
            <p className="text-sm text-muted-foreground">
              {searchQuery || statusFilter !== "all"
                ? "Try clearing your search or changing the status filter."
                : "Start by scheduling your first NSS meeting."}
            </p>
          </div>
        ) : (
          <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-xs">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Project / Unit</th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Date &amp; Time</th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Location</th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</th>
                    <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredMeetings.map((meeting) => (
                    <tr key={meeting._id} className="hover:bg-muted/25 transition-colors">
                      <td className="px-6 py-4 max-w-xs">
                        <p className="font-semibold text-foreground text-sm">{meeting.title}</p>
                        {meeting.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{meeting.description}</p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-sm">
                        <p className="font-medium text-foreground">{meeting.projectName || "All Projects"}</p>
                        <p className="text-xs text-muted-foreground">
                          {meeting.unitNo ? `Unit ${meeting.unitNo}` : "All Units"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm">
                        <p className="font-medium text-foreground">
                          {new Date(meeting.meetingDate).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                        {meeting.startTime && meeting.endTime && (
                          <p className="text-muted-foreground text-xs">
                            {new Date(meeting.startTime).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            –{" "}
                            {new Date(meeting.endTime).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-sm text-muted-foreground">
                        <div className="space-y-1">
                          {meeting.location ? (
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="line-clamp-1 max-w-[160px]">{meeting.location}</span>
                            </div>
                          ) : (
                            <span>N/A</span>
                          )}
                          {meeting.locationCoordinates?.latitude && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium">
                              <Navigation className="w-2.5 h-2.5" />
                              Geo-fenced
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {getStatusBadge(meeting.status)}
                        {meeting.cancelReason && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1" title={meeting.cancelReason}>
                            Reason: {meeting.cancelReason}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/admin/meetings/${meeting._id}/attendance`}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
                            title="Meeting Attendance"
                          >
                            <Users className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => handleEdit(meeting)}
                            className="p-2 text-primary hover:bg-primary/10 rounded-xl transition-colors"
                            title="Edit Meeting"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {meeting.status !== "cancelled" && (
                            <button
                              onClick={() => openCancelModal(meeting)}
                              className="p-2 text-amber-600 hover:bg-amber-50 rounded-xl transition-colors"
                              title="Cancel Meeting"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(meeting._id, meeting.title)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                            title="Delete Meeting"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-border/70">
              {filteredMeetings.map((meeting) => (
                <div key={meeting._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-foreground">{meeting.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {meeting.projectName || "All Projects"} • {meeting.unitNo ? `Unit ${meeting.unitNo}` : "All Units"}
                      </p>
                    </div>
                    {getStatusBadge(meeting.status)}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {new Date(meeting.meetingDate).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    {meeting.location && (
                      <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        {meeting.location}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/50">
                    <Link
                      href={`/admin/meetings/${meeting._id}/attendance`}
                      className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg inline-flex items-center gap-1"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Attendance
                    </Link>
                    <button
                      onClick={() => handleEdit(meeting)}
                      className="px-2.5 py-1.5 text-xs font-medium text-primary bg-primary/5 border border-primary/20 rounded-lg inline-flex items-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    {meeting.status !== "cancelled" && (
                      <button
                        onClick={() => openCancelModal(meeting)}
                        className="p-1.5 text-amber-600 border border-amber-200 rounded-lg hover:bg-amber-50"
                        title="Cancel"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(meeting._id, meeting.title)}
                      className="p-1.5 text-red-500 border border-red-200 rounded-lg hover:bg-red-50"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Add/Edit Modal */}
        {showModal &&
          typeof document !== "undefined" &&
          createPortal(
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[100] p-3 sm:p-4">
              <div className="bg-card rounded-2xl border border-border max-w-3xl w-full flex flex-col max-h-[90dvh] shadow-2xl smooth-modal">
              <div className="flex items-center justify-between p-5 sm:p-6 border-b border-border sticky top-0 bg-card rounded-t-2xl z-10">
                <div>
                  <h2 className="text-xl font-bold text-foreground">
                    {editingMeeting ? "Edit Meeting" : "Add New Meeting"}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Set meeting schedule, unit scope, and optional geo-fencing coordinates
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowModal(false)
                    setEditingMeeting(null)
                    setError(null)
                  }}
                  className="p-2 hover:bg-muted rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 p-5 sm:p-6">
                {error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{error}</div>
                )}

                <form id="meeting-form" onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">
                        Meeting Title <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                        placeholder="Enter meeting title"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Description</label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        rows={3}
                        className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                        placeholder="Enter meeting agenda or description"
                      />
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Project</label>
                      <select
                        value={formData.projectId}
                        onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                      >
                        <option value="">All Projects</option>
                        {projects.map((project) => (
                          <option key={project._id} value={project._id}>
                            {project.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Unit Number</label>
                      <select
                        value={formData.unitNo}
                        onChange={(e) => setFormData({ ...formData, unitNo: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                      >
                        <option value="">All Units</option>
                        {units.map((unit) => (
                          <option key={unit} value={unit}>
                            Unit {unit}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">
                        Meeting Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={formData.meetingDate}
                        onChange={(e) => setFormData({ ...formData, meetingDate: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Start Time</label>
                      <input
                        type="datetime-local"
                        value={formData.startTime}
                        onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">End Time</label>
                      <input
                        type="datetime-local"
                        value={formData.endTime}
                        onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Location</label>
                      <input
                        type="text"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                        placeholder="Enter meeting location"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs sm:text-sm font-medium text-foreground">
                          Location Coordinates (for geo-fencing)
                        </label>
                        <button
                          type="button"
                          onClick={getCurrentLocation}
                          className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
                        >
                          <MapPin className="w-3 h-3" />
                          Get Current Location
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="number"
                          step="any"
                          value={formData.locationLat}
                          onChange={(e) => setFormData({ ...formData, locationLat: e.target.value })}
                          className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                          placeholder="Latitude"
                        />
                        <input
                          type="number"
                          step="any"
                          value={formData.locationLng}
                          onChange={(e) => setFormData({ ...formData, locationLng: e.target.value })}
                          className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                          placeholder="Longitude"
                        />
                      </div>
                    </div>
                  </div>
                </form>
              </div>

              <div className="flex items-center justify-end gap-3 p-5 sm:p-6 border-t border-border sticky bottom-0 bg-card rounded-b-2xl">
                <button
                  onClick={() => {
                    setShowModal(false)
                    setEditingMeeting(null)
                    setError(null)
                  }}
                  className="px-4 py-2 text-sm font-medium text-foreground hover:bg-muted rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="meeting-form"
                  disabled={submitting}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      {editingMeeting ? "Update Meeting" : "Create Meeting"}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>,
            document.body
          )}

        {/* Cancel Modal */}
        {showCancelModal &&
          selectedMeeting &&
          typeof document !== "undefined" &&
          createPortal(
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[100] p-3 sm:p-4">
              <div className="bg-card rounded-2xl border border-border max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl smooth-modal">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-foreground">Cancel Meeting</h2>
                <button
                  onClick={() => {
                    setShowCancelModal(false)
                    setSelectedMeeting(null)
                    setCancelReason("")
                    setError(null)
                  }}
                  className="p-2 hover:bg-muted rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mb-4 p-3 rounded-xl bg-muted/40 border border-border/60">
                <p className="text-sm text-foreground font-semibold">{selectedMeeting.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Date: {new Date(selectedMeeting.meetingDate).toLocaleDateString("en-IN")}
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{error}</div>
              )}

              <div className="mb-4">
                <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">
                  Cancellation Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={4}
                  required
                  className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                  placeholder="Please provide a reason for cancelling this meeting..."
                />
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => {
                    setShowCancelModal(false)
                    setSelectedMeeting(null)
                    setCancelReason("")
                    setError(null)
                  }}
                  className="px-4 py-2 text-sm font-medium text-foreground hover:bg-muted rounded-xl transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={handleCancel}
                  disabled={submitting || !cancelReason.trim()}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Cancelling...
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" />
                      Cancel Meeting
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>,
            document.body
          )}
      </div>
    </ProtectedRoute>
  )
}
