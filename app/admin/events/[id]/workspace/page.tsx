"use client"

import { useEffect, useState, use } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  ArrowLeft,
  Plus,
  Loader2,
  Users,
  Clock,
  Award,
  Trash2,
  CheckCircle2,
  ClipboardList,
} from "lucide-react"
import { toast } from "sonner"

type TaskPhase = "pre_event" | "during_event" | "post_event"

interface WorkspaceEvent {
  _id: string
  title: string
  eventDate: string
  location?: string
  status: string
  checklistStatus?: {
    preEvent: boolean
    duringEvent: boolean
    postEvent: boolean
  }
}

interface TaskCategory {
  _id: string
  name: string
  phase: TaskPhase
  defaultHours: number
  defaultPoints: number
}

interface EventTaskItem {
  _id: string
  title: string
  description: string
  phase: TaskPhase
  requiredSkills: string[]
  maxVolunteers: number
  assignedCount: number
  serviceHours: number
  excellencePoints: number
  priority: string
  difficulty: string
  deadline: string
  allocationMode: "open" | "direct"
  status: string
  isHighValue?: boolean
  categoryId?: { name: string }
  assignedTo?: Array<{ _id: string; name: string; email: string }>
}

const PHASE_LABELS: Record<TaskPhase, string> = {
  pre_event: "Pre-Event",
  during_event: "Event Execution",
  post_event: "Post-Event",
}

export default function EventLifecycleWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [loading, setLoading] = useState(true)
  const [event, setEvent] = useState<WorkspaceEvent | null>(null)
  const [tasks, setTasks] = useState<EventTaskItem[]>([])
  const [submissions, setSubmissions] = useState<any[]>([])
  const [categories, setCategories] = useState<TaskCategory[]>([])
  const [phaseTab, setPhaseTab] = useState<TaskPhase>("pre_event")

  const [createOpen, setCreateOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    title: "",
    description: "",
    phase: "pre_event" as TaskPhase,
    categoryId: "",
    requiredSkills: "",
    maxVolunteers: 2,
    serviceHours: 2,
    excellencePoints: 20,
    priority: "medium",
    difficulty: "moderate",
    deadline: "",
    allocationMode: "open" as "open" | "direct",
    isTeamTask: false,
    isHighValue: false,
  })

  const loadWorkspace = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/events/${id}/tasks`)
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Failed to load event workspace")
        return
      }
      setEvent(data.event)
      setTasks(data.tasks || [])
      setSubmissions(data.submissions || [])
      setCategories(data.categories || [])
    } catch {
      toast.error("Failed to load workspace")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadWorkspace()
  }, [id])

  const openCreateModal = (phase: TaskPhase) => {
    const defaultDate = event?.eventDate ? new Date(event.eventDate).toISOString().slice(0, 16) : ""
    setForm({
      title: "",
      description: "",
      phase,
      categoryId: "",
      requiredSkills: "",
      maxVolunteers: 2,
      serviceHours: 2,
      excellencePoints: 20,
      priority: "medium",
      difficulty: "moderate",
      deadline: defaultDate,
      allocationMode: "open",
      isTeamTask: false,
      isHighValue: false,
    })
    setCreateOpen(true)
  }

  const handleCategoryPick = (catId: string) => {
    const cat = categories.find((c) => c._id === catId)
    setForm((prev) => ({
      ...prev,
      categoryId: catId,
      title: prev.title || (cat ? cat.name : ""),
      serviceHours: cat ? cat.defaultHours : prev.serviceHours,
      excellencePoints: cat ? cat.defaultPoints : prev.excellencePoints,
    }))
  }

  const handleCreateTask = async () => {
    if (!form.title.trim() || !form.description.trim() || !form.deadline) {
      toast.error("Title, description, and deadline are required")
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/events/${id}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          requiredSkills: form.requiredSkills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Failed to create task")
        return
      }
      toast.success("Task added to event lifecycle")
      setCreateOpen(false)
      await loadWorkspace()
    } catch {
      toast.error("Error creating task")
    } finally {
      setSaving(false)
    }
  }

  const handleToggleChecklist = async (field: "preEvent" | "duringEvent" | "postEvent") => {
    if (!event) return
    const next = {
      preEvent: event.checklistStatus?.preEvent ?? false,
      duringEvent: event.checklistStatus?.duringEvent ?? false,
      postEvent: event.checklistStatus?.postEvent ?? false,
      [field]: !(event.checklistStatus?.[field] ?? false),
    }
    try {
      const res = await fetch(`/api/admin/events/${id}/tasks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checklistStatus: next }),
      })
      const data = await res.json()
      if (data.success) {
        setEvent(data.event)
        toast.success("Phase checklist updated")
      }
    } catch {
      toast.error("Failed to update checklist")
    }
  }

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm("Delete this task and its submissions?")) return
    try {
      const res = await fetch(`/api/admin/events/${id}/tasks?taskId=${taskId}`, { method: "DELETE" })
      const data = await res.json()
      if (data.success) {
        toast.success("Task deleted")
        await loadWorkspace()
      }
    } catch {
      toast.error("Failed to delete task")
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    )
  }

  if (!event) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <p className="text-slate-600">Event not found.</p>
        <Link href="/admin/events" className="text-blue-600 underline text-sm mt-2 inline-block">
          Back to Events
        </Link>
      </div>
    )
  }

  const totalHoursCredited = submissions
    .filter((s) => s.reviewStatus === "approved")
    .reduce((acc, s) => acc + (s.hoursAwarded || 0), 0)
  const totalPointsCredited = submissions
    .filter((s) => s.reviewStatus === "approved")
    .reduce((acc, s) => acc + (s.pointsAwarded || 0), 0)
  const pendingReviewCount = submissions.filter((s) => s.reviewStatus === "pending_review").length

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Events
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{event.title} — Lifecycle Workspace</h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {new Date(event.eventDate).toLocaleDateString()} • {event.location || "GBU Campus"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/admin/task-reviews">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ClipboardList className="w-4 h-4" />
              Review Queue ({pendingReviewCount})
            </Button>
          </Link>
          <Button size="sm" onClick={() => openCreateModal(phaseTab)} className="gap-1.5">
            <Plus className="w-4 h-4" />
            Add {PHASE_LABELS[phaseTab]} Task
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Total Tasks</p>
            <p className="text-2xl font-bold text-slate-900">{tasks.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Pending Reviews</p>
            <p className="text-2xl font-bold text-amber-600">{pendingReviewCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Credited Hours</p>
            <p className="text-2xl font-bold text-emerald-600">{totalHoursCredited}h</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Excellence Points</p>
            <p className="text-2xl font-bold text-indigo-600">{totalPointsCredited} pts</p>
          </CardContent>
        </Card>
      </div>

      {/* Phase Checklist */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">3-Stage Event Lifecycle Checklist</CardTitle>
          <CardDescription>Track completion of Pre-Event, Execution, and Post-Event stages.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              ["preEvent", "Pre-Event Ready"],
              ["duringEvent", "Event-Day Executed"],
              ["postEvent", "Post-Event Documented"],
            ] as const
          ).map(([key, label]) => {
            const checked = event.checklistStatus?.[key] ?? false
            return (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl border p-3 bg-slate-50/70"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className={`w-4 h-4 ${checked ? "text-emerald-600" : "text-slate-300"}`} />
                  <span className="text-sm font-medium">{label}</span>
                </div>
                <Switch checked={checked} onCheckedChange={() => handleToggleChecklist(key)} />
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Tasks by Phase */}
      <Tabs value={phaseTab} onValueChange={(v) => setPhaseTab(v as TaskPhase)}>
        <TabsList className="grid w-full grid-cols-3 h-auto max-w-lg">
          <TabsTrigger value="pre_event" className="text-xs sm:text-sm px-2 py-2">
            Pre-Event ({tasks.filter((t) => t.phase === "pre_event").length})
          </TabsTrigger>
          <TabsTrigger value="during_event" className="text-xs sm:text-sm px-2 py-2">
            Execution ({tasks.filter((t) => t.phase === "during_event").length})
          </TabsTrigger>
          <TabsTrigger value="post_event" className="text-xs sm:text-sm px-2 py-2">
            Post-Event ({tasks.filter((t) => t.phase === "post_event").length})
          </TabsTrigger>
        </TabsList>

        {(["pre_event", "during_event", "post_event"] as TaskPhase[]).map((phase) => {
          const list = tasks.filter((t) => t.phase === phase)
          return (
            <TabsContent key={phase} value={phase} className="mt-4">
              {list.length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center space-y-3">
                    <p className="text-sm text-slate-500">No {PHASE_LABELS[phase]} tasks created yet.</p>
                    <Button size="sm" onClick={() => openCreateModal(phase)} className="gap-1.5">
                      <Plus className="w-4 h-4" />
                      Create First {PHASE_LABELS[phase]} Task
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {list.map((task) => (
                    <Card key={task._id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            <Badge variant="secondary" className="text-xs capitalize">
                              {task.allocationMode}
                            </Badge>
                            <Badge variant="outline" className="text-xs capitalize">
                              {task.priority}
                            </Badge>
                            {task.isHighValue && (
                              <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-xs">
                                High-Value
                              </Badge>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-red-600"
                            onClick={() => handleDeleteTask(task._id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                        <CardTitle className="text-base pt-1">{task.title}</CardTitle>
                        <CardDescription className="text-xs line-clamp-2">{task.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3 text-xs">
                        <div className="flex flex-wrap items-center gap-3 text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" />
                            {task.assignedCount}/{task.maxVolunteers} slots
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {task.serviceHours}h
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Award className="w-3.5 h-3.5" />
                            {task.excellencePoints} pts
                          </span>
                        </div>
                        {task.requiredSkills?.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {task.requiredSkills.map((s) => (
                              <Badge key={s} variant="outline" className="text-[11px]">
                                {s}
                              </Badge>
                            ))}
                          </div>
                        )}
                        <div className="text-slate-500">
                          Deadline: {new Date(task.deadline).toLocaleString()}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          )
        })}
      </Tabs>

      {/* Add Task Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Event Lifecycle Task</DialogTitle>
            <DialogDescription>Publish a task to the Volunteer Marketplace or assign directly.</DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Phase</Label>
                <Select value={form.phase} onValueChange={(v) => setForm({ ...form, phase: v as TaskPhase })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pre_event">Pre-Event</SelectItem>
                    <SelectItem value="during_event">Event Execution</SelectItem>
                    <SelectItem value="post_event">Post-Event</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Template Category (Optional)</Label>
                <Select value={form.categoryId} onValueChange={handleCategoryPick}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose category..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories
                      .filter((c) => c.phase === form.phase)
                      .map((c) => (
                        <SelectItem key={c._id} value={c._id}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Task Title</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Design Main Event Poster & Reel"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Description & Expected Deliverables</Label>
              <Textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Explain exact responsibilities and what proof/deliverable must be uploaded..."
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Max Volunteers</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.maxVolunteers}
                  onChange={(e) => setForm({ ...form, maxVolunteers: Number(e.target.value || 1) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Service Hours</Label>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  value={form.serviceHours}
                  onChange={(e) => setForm({ ...form, serviceHours: Number(e.target.value || 0) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Points</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.excellencePoints}
                  onChange={(e) => setForm({ ...form, excellencePoints: Number(e.target.value || 0) })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Deadline</Label>
                <Input
                  type="datetime-local"
                  value={form.deadline}
                  onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Required Skills (comma-separated)</Label>
                <Input
                  value={form.requiredSkills}
                  onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })}
                  placeholder="Canva, Photography, Anchoring"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">High-Value Task Cooldown</p>
                <p className="text-xs text-slate-500">Applies anti-monopoly rotation cooldown</p>
              </div>
              <Switch
                checked={form.isHighValue}
                onCheckedChange={(v) => setForm({ ...form, isHighValue: v })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateTask} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Publish Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
