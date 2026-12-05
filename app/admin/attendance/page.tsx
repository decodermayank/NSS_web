"use client"

import { useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import ProtectedRoute from "@/components/auth/ProtectedRoute"
import AdminHeader from "@/components/admin/AdminHeader"
import { useToast } from "@/hooks/use-toast"
import {
  Loader2,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  MapPin,
  Image as ImageIcon,
  Eye,
  X,
  CheckCheck,
  Camera,
  ClipboardCheck,
} from "lucide-react"

interface AttendanceRecord {
  _id: string
  volunteerId: { _id: string; name: string; email: string }
  projectId?: { _id: string; title: string }
  eventId?: {
    _id: string
    title: string
    eventDate?: string
    startTime?: string
    endTime?: string
    nssHours?: number
  }
  startTime?: string
  endTime?: string
  startPhoto?: string
  endPhoto?: string
  startLocation?: { latitude?: number; longitude?: number; address?: string }
  endLocation?: { latitude?: number; longitude?: number; address?: string }
  hoursWorked?: number
  pendingHours?: number
  reviewStatus: "pending" | "approved" | "rejected"
  reviewNotes?: string
  reviewedAt?: string
  status: string
  workDescription?: string
  createdAt?: string
}

export default function AttendanceReviewPage() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [bulkApproving, setBulkApproving] = useState(false)
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [error, setError] = useState<string | null>(null)
  const [reviewStatus, setReviewStatus] = useState<"pending" | "approved" | "rejected" | "all">("pending")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null)
  const [notes, setNotes] = useState("")
  const [hoursInput, setHoursInput] = useState("")
  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; label: string } | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(timer)
  }, [search])

  const loadAttendances = async () => {
    try {
      setLoading(true)
      setError(null)
      const params = new URLSearchParams()
      if (reviewStatus && reviewStatus !== "all") {
        params.set("reviewStatus", reviewStatus)
      }
      if (debouncedSearch.trim()) {
        params.set("search", debouncedSearch.trim())
      }
      const res = await fetch(`/api/admin/attendance?${params.toString()}`)
      const data = await res.json()
      if (data.success) {
        setRecords(data.attendances || [])
        setSelectedIds([])
      } else {
        setError(data.message || "Failed to load attendance records")
      }
    } catch (err) {
      console.error("Attendance fetch error:", err)
      setError("Failed to load attendance records")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAttendances()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewStatus, debouncedSearch])

  const counts = useMemo(() => {
    const pending = records.filter((r) => r.reviewStatus === "pending").length
    const approved = records.filter((r) => r.reviewStatus === "approved").length
    const rejected = records.filter((r) => r.reviewStatus === "rejected").length
    const withPhotos = records.filter((r) => Boolean(r.startPhoto || r.endPhoto)).length
    return { total: records.length, pending, approved, rejected, withPhotos }
  }, [records])

  const pendingRecords = useMemo(() => records.filter((r) => r.reviewStatus === "pending"), [records])

  const toggleSelectAll = () => {
    if (selectedIds.length === pendingRecords.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(pendingRecords.map((r) => r._id))
    }
  }

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const handleQuickApprove = async (record: AttendanceRecord) => {
    try {
      setSubmitting(true)
      const res = await fetch("/api/admin/attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendanceId: record._id,
          action: "approve",
        }),
      })
      const data = await res.json()
      if (data.success) {
        toast({
          title: "Attendance approved",
          description: `${record.volunteerId?.name || "Volunteer"} approved for ${record.eventId?.title || "event"}.`,
        })
        await loadAttendances()
      } else {
        toast({ title: "Error", description: data.message || "Failed to approve", variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "Failed to approve attendance", variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return
    if (!confirm(`Approve ${selectedIds.length} selected pending attendance record(s) with their eligible hours?`)) return

    setBulkApproving(true)
    let successCount = 0
    for (const id of selectedIds) {
      try {
        const res = await fetch("/api/admin/attendance", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attendanceId: id, action: "approve" }),
        })
        const data = await res.json()
        if (data.success) successCount++
      } catch {
        // continue remaining
      }
    }
    setBulkApproving(false)
    toast({
      title: "Bulk approval complete",
      description: `Approved ${successCount} of ${selectedIds.length} attendance submissions.`,
    })
    await loadAttendances()
  }

  const handleAction = async (action: "approve" | "reject") => {
    if (!selectedRecord) return
    if (action === "reject" && !notes.trim()) {
      setError("Please provide a reason for rejection")
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const payload: any = {
        attendanceId: selectedRecord._id,
        action,
        notes: notes.trim() || undefined,
      }
      if (action === "approve") {
        payload.hours = hoursInput ? Number(hoursInput) : undefined
      }
      const res = await fetch("/api/admin/attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (data.success) {
        toast({
          title: action === "approve" ? "Attendance approved" : "Attendance rejected",
          description: `${selectedRecord.volunteerId?.name || "Volunteer"}'s submission has been ${action}d.`,
        })
        setSelectedRecord(null)
        setNotes("")
        setHoursInput("")
        await loadAttendances()
      } else {
        setError(data.message || "Failed to update attendance")
      }
    } catch (err) {
      console.error("Attendance update error:", err)
      setError("Failed to update attendance")
    } finally {
      setSubmitting(false)
    }
  }

  const openReviewModal = (record: AttendanceRecord) => {
    setSelectedRecord(record)
    setNotes(record.reviewNotes || "")
    setError(null)
    setHoursInput(
      record.pendingHours && record.pendingHours > 0
        ? record.pendingHours.toString()
        : record.hoursWorked?.toString() || ""
    )
  }

  const getReviewBadge = (status: AttendanceRecord["reviewStatus"]) => {
    const config = {
      pending: {
        label: "Pending",
        classes: "bg-amber-50 text-amber-700 border-amber-200/80",
        dot: "bg-amber-500",
      },
      approved: {
        label: "Approved",
        classes: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
        dot: "bg-emerald-500",
      },
      rejected: {
        label: "Rejected",
        classes: "bg-rose-50 text-rose-700 border-rose-200/80",
        dot: "bg-rose-500",
      },
    } as const
    const state = config[status] || config.pending
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${state.classes}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${state.dot}`} />
        {state.label}
      </span>
    )
  }

  const selectedHours = useMemo(() => {
    if (!selectedRecord) return 0
    if (selectedRecord.pendingHours && selectedRecord.pendingHours > 0) return selectedRecord.pendingHours
    return selectedRecord.hoursWorked || 0
  }, [selectedRecord])

  return (
    <ProtectedRoute requiredRole="sub-admin" requiredPermission="events.manage">
      <AdminHeader
        title="Attendance Review"
        subtitle="Verify volunteer attendance submissions, photo evidence, and NSS hours"
        action={
          selectedIds.length > 0 ? (
            <button
              onClick={handleBulkApprove}
              disabled={bulkApproving}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-emerald-700 transition-all shadow-xs active:scale-95 shrink-0 disabled:opacity-60"
            >
              {bulkApproving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCheck className="w-4 h-4" />}
              Approve Selected ({selectedIds.length})
            </button>
          ) : undefined
        }
      />

      <div className="p-3 sm:p-5 md:p-6 space-y-4 sm:space-y-6 admin-fade-in">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="admin-stat-card group">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Showing Records
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">{counts.total}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <ClipboardCheck className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() => setReviewStatus("pending")}
            className={`admin-stat-card group cursor-pointer ${reviewStatus === "pending" ? "ring-2 ring-amber-400" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5 flex items-center gap-1.5">
                  Pending
                  {counts.pending > 0 && <span className="admin-pending-dot inline-block" />}
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">{counts.pending}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Clock className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() => setReviewStatus("approved")}
            className={`admin-stat-card group cursor-pointer ${reviewStatus === "approved" ? "ring-2 ring-emerald-400" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Approved
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">{counts.approved}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <CheckCircle className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="admin-stat-card group">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  With Photo Proof
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">{counts.withPhotos}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Camera className="w-5 h-5" />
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
              placeholder="Search by volunteer name, email, or event title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {(
              [
                { id: "pending", label: "Pending" },
                { id: "approved", label: "Approved" },
                { id: "rejected", label: "Rejected" },
                { id: "all", label: "All" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setReviewStatus(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
                  reviewStatus === tab.id
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                    : "bg-muted/40 hover:bg-muted text-muted-foreground border border-border"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{error}</div>
        )}

        {loading ? (
          <div className="admin-card space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-3 border-b border-border/60 last:border-0">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-48 bg-slate-200/70 animate-pulse rounded" />
                  <div className="h-3 w-64 bg-slate-100 animate-pulse rounded" />
                </div>
                <div className="h-7 w-24 bg-slate-200/70 animate-pulse rounded-xl" />
              </div>
            ))}
          </div>
        ) : records.length === 0 ? (
          <div className="admin-card py-14 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Clock className="w-7 h-7" />
            </div>
            <p className="text-base font-semibold text-foreground mb-1">No attendance submissions</p>
            <p className="text-muted-foreground text-sm">
              {reviewStatus === "pending"
                ? "All caught up! No pending reviews right now."
                : "No records found for the selected filter."}
            </p>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/40 border-b border-border text-left">
                  <tr>
                    <th className="px-4 py-3.5 w-10">
                      {pendingRecords.length > 0 && (
                        <input
                          type="checkbox"
                          checked={selectedIds.length === pendingRecords.length && pendingRecords.length > 0}
                          onChange={toggleSelectAll}
                          className="rounded border-border"
                          title="Select all pending"
                        />
                      )}
                    </th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Volunteer</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Event</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Hours</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Evidence</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {records.map((record) => (
                    <tr key={record._id} className="hover:bg-muted/25 transition-colors">
                      <td className="px-4 py-4">
                        {record.reviewStatus === "pending" && (
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(record._id)}
                            onChange={() => toggleSelectOne(record._id)}
                            className="rounded border-border"
                          />
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-sm text-foreground">{record.volunteerId?.name || "Volunteer"}</div>
                        <div className="text-xs text-muted-foreground">{record.volunteerId?.email}</div>
                      </td>
                      <td className="px-5 py-4 text-sm">
                        <div className="font-medium text-foreground">{record.eventId?.title || "Event"}</div>
                        <div className="text-xs text-muted-foreground">
                          {record.eventId?.eventDate
                            ? new Date(record.eventId.eventDate).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : "—"}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm">
                        {record.pendingHours && record.pendingHours > 0 ? (
                          <span className="font-semibold text-foreground">{record.pendingHours}h</span>
                        ) : (
                          <span className="text-muted-foreground font-medium">{record.hoursWorked || 0}h</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          {record.startPhoto || record.endPhoto ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200/70">
                              <Camera className="w-3 h-3" />
                              {[record.startPhoto, record.endPhoto].filter(Boolean).length} photo(s)
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">No photo</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">{getReviewBadge(record.reviewStatus)}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {record.reviewStatus === "pending" && (
                            <button
                              onClick={() => handleQuickApprove(record)}
                              disabled={submitting}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors disabled:opacity-50"
                              title="Quick approve with eligible hours"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          )}
                          <button
                            onClick={() => openReviewModal(record)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-xl hover:bg-muted transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Review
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
              {records.map((record) => (
                <div key={record._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-foreground truncate">
                        {record.volunteerId?.name || "Volunteer"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{record.volunteerId?.email}</p>
                    </div>
                    {getReviewBadge(record.reviewStatus)}
                  </div>

                  <div className="text-xs text-muted-foreground space-y-1">
                    <p className="font-medium text-foreground">{record.eventId?.title || "Event"}</p>
                    <div className="flex items-center justify-between">
                      <span>
                        Hours:{" "}
                        <strong className="text-foreground">
                          {record.pendingHours && record.pendingHours > 0
                            ? `${record.pendingHours}h`
                            : `${record.hoursWorked || 0}h`}
                        </strong>
                      </span>
                      {record.startPhoto || record.endPhoto ? (
                        <span className="inline-flex items-center gap-1 text-blue-600 font-medium">
                          <Camera className="w-3 h-3" /> Photo proof
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/50">
                    {record.reviewStatus === "pending" && (
                      <button
                        onClick={() => handleQuickApprove(record)}
                        disabled={submitting}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        Quick Approve
                      </button>
                    )}
                    <button
                      onClick={() => openReviewModal(record)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-lg hover:bg-muted"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Review Modal */}
      {selectedRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[100] p-3 sm:p-4">
            <div className="bg-card rounded-2xl border border-border shadow-2xl max-w-4xl w-full max-h-[90dvh] overflow-y-auto smooth-modal">
            <div className="flex flex-wrap items-start justify-between gap-2 p-5 sm:p-6 border-b border-border">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground mb-1 uppercase tracking-wider">Attendance Review</p>
                <h2 className="text-xl sm:text-2xl font-bold text-foreground">{selectedRecord.eventId?.title || "Event"}</h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  {selectedRecord.eventId?.eventDate ? new Date(selectedRecord.eventId.eventDate).toLocaleString("en-IN") : "—"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {getReviewBadge(selectedRecord.reviewStatus)}
                <button
                  onClick={() => {
                    setSelectedRecord(null)
                    setNotes("")
                    setHoursInput("")
                    setError(null)
                  }}
                  className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-muted/40 p-4 rounded-xl border border-border">
                  <p className="text-xs text-muted-foreground mb-1">Volunteer</p>
                  <p className="font-semibold text-foreground">{selectedRecord.volunteerId?.name}</p>
                  <p className="text-sm text-muted-foreground">{selectedRecord.volunteerId?.email}</p>
                </div>
                <div className="bg-muted/40 p-4 rounded-xl border border-border">
                  <p className="text-xs text-muted-foreground mb-1">Project</p>
                  <p className="font-semibold text-foreground">{selectedRecord.projectId?.title || "—"}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-border p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-foreground">Start Attendance</span>
                    <Clock className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">
                    {selectedRecord.startTime ? new Date(selectedRecord.startTime).toLocaleString("en-IN") : "Not recorded"}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {selectedRecord.startLocation?.address || "No address"}
                  </p>
                  {selectedRecord.startPhoto ? (
                    <img
                      src={selectedRecord.startPhoto}
                      alt="Start"
                      onClick={() => setZoomPhoto({ src: selectedRecord.startPhoto!, label: "Start Attendance Photo" })}
                      className="mt-3 rounded-xl border border-border object-cover w-full h-44 cursor-zoom-in hover:opacity-95 transition-opacity"
                    />
                  ) : (
                    <div className="mt-3 h-44 border border-dashed border-border rounded-xl flex flex-col items-center justify-center text-muted-foreground text-sm">
                      <ImageIcon className="w-6 h-6 mb-2" />
                      No photo
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-foreground">End Attendance</span>
                    <CheckCircle className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">
                    {selectedRecord.endTime ? new Date(selectedRecord.endTime).toLocaleString("en-IN") : "Not recorded"}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {selectedRecord.endLocation?.address || "No address"}
                  </p>
                  {selectedRecord.endPhoto ? (
                    <img
                      src={selectedRecord.endPhoto}
                      alt="End"
                      onClick={() => setZoomPhoto({ src: selectedRecord.endPhoto!, label: "End Attendance Photo" })}
                      className="mt-3 rounded-xl border border-border object-cover w-full h-44 cursor-zoom-in hover:opacity-95 transition-opacity"
                    />
                  ) : (
                    <div className="mt-3 h-44 border border-dashed border-border rounded-xl flex flex-col items-center justify-center text-muted-foreground text-sm">
                      <ImageIcon className="w-6 h-6 mb-2" />
                      No photo
                    </div>
                  )}
                </div>
              </div>

              {selectedRecord.workDescription && (
                <div className="border border-border rounded-xl p-4">
                  <p className="text-sm font-semibold text-foreground mb-1.5">Work Description</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{selectedRecord.workDescription}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="border border-border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground mb-1">Eligible Hours</p>
                  <p className="text-2xl font-bold text-foreground">{selectedHours}h</p>
                </div>
                <div className="border border-border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground mb-1">Event Hours</p>
                  <p className="text-2xl font-bold text-foreground">{selectedRecord.eventId?.nssHours || "—"}</p>
                </div>
                <div className="border border-border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground mb-1">Current Status</p>
                  <p className="text-lg font-semibold capitalize">{selectedRecord.reviewStatus}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border border-border rounded-xl p-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Approved Hours</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={hoursInput}
                    onChange={(e) => setHoursInput(e.target.value)}
                    placeholder={selectedHours.toString()}
                    className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 outline-none"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Leave blank to use eligible hours.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Review Notes</label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add an internal note or rejection reason"
                    className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 justify-end pt-2">
                <button
                  onClick={() => {
                    setSelectedRecord(null)
                    setNotes("")
                    setHoursInput("")
                    setError(null)
                  }}
                  className="px-4 py-2 text-sm font-medium border border-border rounded-xl hover:bg-muted transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={() => handleAction("reject")}
                  disabled={submitting}
                  className="inline-flex items-center px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  <XCircle className="w-4 h-4 mr-2" />
                  Reject
                </button>
                <button
                  onClick={() => handleAction("approve")}
                  disabled={submitting}
                  className="inline-flex items-center px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                  Approve
                </button>
              </div>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Photo Zoom Lightbox */}
      {zoomPhoto &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setZoomPhoto(null)}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center z-[110] p-4"
          >
            <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between text-white mb-2">
                <span className="text-sm font-semibold">{zoomPhoto.label}</span>
                <button
                  onClick={() => setZoomPhoto(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <img src={zoomPhoto.src} alt={zoomPhoto.label} className="w-full max-h-[80dvh] object-contain rounded-2xl border border-white/10" />
            </div>
          </div>,
          document.body
        )}
    </ProtectedRoute>
  )
}
