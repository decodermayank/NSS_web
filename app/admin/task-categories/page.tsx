"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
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
import { Textarea } from "@/components/ui/textarea"
import { Loader2, Plus, Trash2, Edit2, Sliders, Layers, ShieldCheck, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"

type TaskPhase = "pre_event" | "during_event" | "post_event"

interface TaskCategory {
  _id: string
  name: string
  phase: TaskPhase
  description: string
  defaultHours: number
  defaultPoints: number
  isActive: boolean
  sortOrder: number
}

interface PortalConfig {
  rubricWeights: {
    completion: number
    timeliness: number
    quality: number
    initiative: number
    teamwork: number
  }
  antiMonopoly: {
    maxActiveTasksPerVolunteer: number
    highValueCooldownDays: number
  }
  leaderboard: {
    publicVisible: boolean
  }
}

const PHASE_META: Record<TaskPhase, { label: string; color: string }> = {
  pre_event: { label: "Pre-Event", color: "bg-sky-100 text-sky-800 border-sky-200" },
  during_event: { label: "Event Execution", color: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  post_event: { label: "Post-Event", color: "bg-purple-100 text-purple-800 border-purple-200" },
}

export default function AdminTaskCategoriesPage() {
  const [loading, setLoading] = useState(true)
  const [savingConfig, setSavingConfig] = useState(false)
  const [categories, setCategories] = useState<TaskCategory[]>([])
  const [config, setConfig] = useState<PortalConfig | null>(null)
  const [activePhase, setActivePhase] = useState<TaskPhase>("pre_event")

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<TaskCategory | null>(null)
  const [form, setForm] = useState({
    name: "",
    phase: "pre_event" as TaskPhase,
    description: "",
    defaultHours: 2,
    defaultPoints: 20,
    sortOrder: 0,
  })
  const [submitting, setSubmitting] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const [catRes, cfgRes] = await Promise.all([
        fetch("/api/admin/task-categories"),
        fetch("/api/admin/portal-config"),
      ])
      const [catData, cfgData] = await Promise.all([catRes.json(), cfgRes.json()])
      if (catData.success) setCategories(catData.categories)
      if (cfgData.success) setConfig(cfgData.config)
    } catch {
      toast.error("Failed to load task categories & config")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const openCreate = (phase: TaskPhase) => {
    setEditing(null)
    setForm({
      name: "",
      phase,
      description: "",
      defaultHours: 2,
      defaultPoints: 20,
      sortOrder: categories.filter((c) => c.phase === phase).length + 1,
    })
    setDialogOpen(true)
  }

  const openEdit = (cat: TaskCategory) => {
    setEditing(cat)
    setForm({
      name: cat.name,
      phase: cat.phase,
      description: cat.description,
      defaultHours: cat.defaultHours,
      defaultPoints: cat.defaultPoints,
      sortOrder: cat.sortOrder,
    })
    setDialogOpen(true)
  }

  const handleSaveCategory = async () => {
    if (!form.name.trim()) {
      toast.error("Category name is required")
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch("/api/admin/task-categories", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing._id, ...form } : form),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Failed to save category")
        return
      }
      toast.success(editing ? "Category updated" : "Category created")
      setDialogOpen(false)
      await loadData()
    } catch {
      toast.error("Network error saving category")
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleActive = async (cat: TaskCategory) => {
    try {
      const res = await fetch("/api/admin/task-categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cat._id, isActive: !cat.isActive }),
      })
      const data = await res.json()
      if (data.success) {
        setCategories((prev) => prev.map((c) => (c._id === cat._id ? data.category : c)))
        toast.success(data.category.isActive ? "Category enabled" : "Category disabled")
      }
    } catch {
      toast.error("Failed to toggle category")
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this task category?")) return
    try {
      const res = await fetch(`/api/admin/task-categories?id=${id}`, { method: "DELETE" })
      const data = await res.json()
      if (data.success) {
        setCategories((prev) => prev.filter((c) => c._id !== id))
        toast.success("Category deleted")
      }
    } catch {
      toast.error("Failed to delete category")
    }
  }

  const rubricSum = config
    ? config.rubricWeights.completion +
      config.rubricWeights.timeliness +
      config.rubricWeights.quality +
      config.rubricWeights.initiative +
      config.rubricWeights.teamwork
    : 100

  const handleSaveConfig = async () => {
    if (!config) return
    if (rubricSum !== 100) {
      toast.error(`Rubric weights must sum to 100% (currently ${rubricSum}%)`)
      return
    }
    setSavingConfig(true)
    try {
      const res = await fetch("/api/admin/portal-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Failed to save configuration")
        return
      }
      setConfig(data.config)
      toast.success("Rubric & governance settings saved")
    } catch {
      toast.error("Failed to save configuration")
    } finally {
      setSavingConfig(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Task Categories & Rubric Governance
          </h1>
          <p className="text-sm text-slate-600">
            Configure Pre-Event, Execution, and Post-Event task templates, 100-pt rubric weights, and fairness caps.
          </p>
        </div>
        <Button onClick={() => openCreate(activePhase)} className="w-full sm:w-auto gap-2">
          <Plus className="w-4 h-4" />
          New Category
        </Button>
      </div>

      <Tabs defaultValue="categories" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="categories" className="gap-2">
            <Layers className="w-4 h-4" />
            Task Categories
          </TabsTrigger>
          <TabsTrigger value="rubric" className="gap-2">
            <Sliders className="w-4 h-4" />
            Rubric & Fairness
          </TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["pre_event", "during_event", "post_event"] as TaskPhase[]).map((phase) => {
              const count = categories.filter((c) => c.phase === phase).length
              const active = activePhase === phase
              return (
                <button
                  key={phase}
                  onClick={() => setActivePhase(phase)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition-all ${
                    active
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {PHASE_META[phase].label} ({count})
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories
              .filter((c) => c.phase === activePhase)
              .map((cat) => (
                <Card key={cat._id} className={!cat.isActive ? "opacity-60" : ""}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant="outline" className={PHASE_META[cat.phase].color}>
                        {PHASE_META[cat.phase].label}
                      </Badge>
                      <Switch
                        checked={cat.isActive}
                        onCheckedChange={() => handleToggleActive(cat)}
                        aria-label={`Toggle ${cat.name}`}
                      />
                    </div>
                    <CardTitle className="text-base pt-2">{cat.name}</CardTitle>
                    <CardDescription className="text-xs line-clamp-2">
                      {cat.description || "No description"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2">
                      <span className="text-slate-600">
                        Default Hours: <strong className="text-slate-900">{cat.defaultHours}h</strong>
                      </span>
                      <span className="text-slate-600">
                        Points: <strong className="text-slate-900">{cat.defaultPoints} pts</strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => openEdit(cat)} className="gap-1">
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(cat._id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>
        </TabsContent>

        <TabsContent value="rubric" className="space-y-4">
          {config && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">100-Point Task Evaluation Rubric</CardTitle>
                    <Badge variant={rubricSum === 100 ? "default" : "destructive"}>
                      Total: {rubricSum}%
                    </Badge>
                  </div>
                  <CardDescription>
                    Weights used when Programme Officers & Coordinators score submitted task deliverables.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(
                    [
                      ["completion", "Task Completion (%)"],
                      ["timeliness", "Timeliness & Deadlines (%)"],
                      ["quality", "Deliverable Quality (%)"],
                      ["initiative", "Initiative & Creativity (%)"],
                      ["teamwork", "Teamwork & Coordination (%)"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between gap-4">
                      <Label className="text-sm">{label}</Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        className="w-24 text-right"
                        value={config.rubricWeights[key]}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            rubricWeights: {
                              ...config.rubricWeights,
                              [key]: Number(e.target.value || 0),
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Anti-Monopoly & Leaderboard Policy
                  </CardTitle>
                  <CardDescription>
                    Ensure fair opportunity distribution across all enrolled NSS volunteers.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Max Active Tasks per Volunteer</Label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={config.antiMonopoly.maxActiveTasksPerVolunteer}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          antiMonopoly: {
                            ...config.antiMonopoly,
                            maxActiveTasksPerVolunteer: Number(e.target.value || 1),
                          },
                        })
                      }
                    />
                    <p className="text-xs text-slate-500">
                      Volunteers cannot claim new open marketplace tasks once they reach this active limit.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label>High-Value Task Cooldown (Days)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={90}
                      value={config.antiMonopoly.highValueCooldownDays}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          antiMonopoly: {
                            ...config.antiMonopoly,
                            highValueCooldownDays: Number(e.target.value || 0),
                          },
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-medium">Public Champions League</p>
                      <p className="text-xs text-slate-500">Allow general students to view /leaderboard</p>
                    </div>
                    <Switch
                      checked={config.leaderboard.publicVisible}
                      onCheckedChange={(checked) =>
                        setConfig({ ...config, leaderboard: { publicVisible: checked } })
                      }
                    />
                  </div>

                  <Button onClick={handleSaveConfig} disabled={savingConfig} className="w-full gap-2">
                    {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Save Governance Settings
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Task Category" : "New Task Category"}</DialogTitle>
            <DialogDescription>Define a reusable category for Event Lifecycle Tasks.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Category Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Stage & Sound Setup"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Event Phase</Label>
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
              <Label>Description</Label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Default Hours</Label>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  value={form.defaultHours}
                  onChange={(e) => setForm({ ...form, defaultHours: Number(e.target.value || 0) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Default Points</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.defaultPoints}
                  onChange={(e) => setForm({ ...form, defaultPoints: Number(e.target.value || 0) })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveCategory} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
