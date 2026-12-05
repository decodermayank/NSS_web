"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Loader2,
  Clock,
  Award,
  Users,
  Search,
  Upload,
  CheckCircle2,
  Briefcase,
  ShieldAlert,
} from "lucide-react"
import { toast } from "sonner"

export default function VolunteerOpportunitiesPage() {
  const [loading, setLoading] = useState(true)
  const [tasks, setTasks] = useState<any[]>([])
  const [mySubmissions, setMySubmissions] = useState<any[]>([])
  const [fairness, setFairness] = useState({ activeTaskCount: 0, maxActiveTasksPerVolunteer: 3 })
  const [search, setSearch] = useState("")
  const [phaseFilter, setPhaseFilter] = useState("all")

  const [submitTask, setSubmitTask] = useState<any | null>(null)
  const [deliverableUrl, setDeliverableUrl] = useState("")
  const [deliverableLabel, setDeliverableLabel] = useState("Proof / Deliverable")
  const [submissionNote, setSubmissionNote] = useState("")
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/volunteer/opportunities")
      const data = await res.json()
      if (data.success) {
        setTasks(data.tasks || [])
        setMySubmissions(data.mySubmissions || [])
        if (data.fairness) setFairness(data.fairness)
      }
    } catch {
      toast.error("Failed to load opportunities")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleApply = async (taskId: string) => {
    try {
      const res = await fetch("/api/volunteer/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply", taskId }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Could not claim task")
        return
      }
      toast.success(data.message || "Task claimed!")
      await loadData()
    } catch {
      toast.error("Network error")
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await fetch("/api/upload", { method: "POST", body: fd })
      const data = await res.json()
      if (data.url || data.secure_url) {
        setDeliverableUrl(data.url || data.secure_url)
        setDeliverableLabel(file.name)
        toast.success("File uploaded!")
      } else {
        toast.error(data.message || "Upload failed — you can paste a Google Drive / link instead")
      }
    } catch {
      toast.error("Upload failed — paste a Drive/Canva URL instead")
    } finally {
      setUploading(false)
    }
  }

  const handleSubmitDeliverable = async () => {
    if (!submitTask) return
    setSubmitting(true)
    try {
      const deliverables = deliverableUrl.trim()
        ? [{ type: "link", url: deliverableUrl.trim(), label: deliverableLabel || "Deliverable" }]
        : []
      const res = await fetch("/api/volunteer/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          taskId: submitTask.taskId?._id || submitTask._id,
          deliverables,
          submissionNote,
        }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Submission failed")
        return
      }
      toast.success(data.message || "Deliverable submitted!")
      setSubmitTask(null)
      setDeliverableUrl("")
      setSubmissionNote("")
      await loadData()
    } catch {
      toast.error("Network error submitting deliverable")
    } finally {
      setSubmitting(false)
    }
  }

  const myTaskMap = new Map(mySubmissions.map((s) => [s.taskId?._id || s.taskId, s]))

  const filteredTasks = tasks.filter((t) => {
    if (phaseFilter !== "all" && t.phase !== phaseFilter) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.eventId?.title || "").toLowerCase().includes(q) ||
        (t.requiredSkills || []).some((s: string) => s.toLowerCase().includes(q))
      )
    }
    return true
  })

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
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Explore NSS Opportunities</h1>
          <p className="text-sm text-slate-600">
            Claim Pre-Event, Execution, and Post-Event tasks to earn verified Service Hours & Excellence Points.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 text-xs font-medium text-slate-700 self-start">
          <ShieldAlert className="w-4 h-4 text-blue-600" />
          Active Tasks: {fairness.activeTaskCount} / {fairness.maxActiveTasksPerVolunteer}
        </div>
      </div>

      <Tabs defaultValue="marketplace" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="marketplace" className="gap-1.5">
            <Briefcase className="w-4 h-4" />
            Open Tasks ({filteredTasks.length})
          </TabsTrigger>
          <TabsTrigger value="my-tasks" className="gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            My Tasks ({mySubmissions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="marketplace" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by task, event, or skill..."
                className="pl-9"
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[
                ["all", "All"],
                ["pre_event", "Pre-Event"],
                ["during_event", "Execution"],
                ["post_event", "Post-Event"],
              ].map(([val, lbl]) => (
                <button
                  key={val}
                  onClick={() => setPhaseFilter(val)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap border ${
                    phaseFilter === val
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-slate-500">
                No open opportunities match your filter right now.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTasks.map((task) => {
                const sub = myTaskMap.get(task._id)
                const slotsLeft = Math.max(0, task.maxVolunteers - task.assignedCount)
                return (
                  <Card key={task._id} className="flex flex-col justify-between">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="text-[11px] capitalize">
                          {task.phase.replace("_", " ")}
                        </Badge>
                        <span className="text-xs font-medium text-emerald-700">
                          {slotsLeft} {slotsLeft === 1 ? "slot" : "slots"} left
                        </span>
                      </div>
                      <CardTitle className="text-base pt-1">{task.title}</CardTitle>
                      <CardDescription className="text-xs">
                        {task.eventId?.title || "Campus Event"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <p className="text-slate-600 line-clamp-3">{task.description}</p>
                      <div className="flex flex-wrap gap-3 text-slate-700 bg-slate-50 rounded-lg p-2.5">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                          <strong>{task.serviceHours}h</strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Award className="w-3.5 h-3.5 text-amber-600" />
                          <strong>{task.excellencePoints} pts</strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-slate-500" />
                          {task.assignedCount}/{task.maxVolunteers}
                        </span>
                      </div>
                      <div className="text-slate-500">
                        Due: {new Date(task.deadline).toLocaleDateString()}
                      </div>

                      {sub ? (
                        <Button
                          variant="secondary"
                          className="w-full"
                          onClick={() => setSubmitTask(sub)}
                          disabled={sub.reviewStatus === "approved"}
                        >
                          {sub.reviewStatus === "approved"
                            ? `Approved (${sub.finalScore}/100)`
                            : sub.reviewStatus === "pending_review"
                              ? "Submitted (In Review)"
                              : "Submit Deliverable"}
                        </Button>
                      ) : (
                        <Button
                          className="w-full"
                          disabled={slotsLeft === 0}
                          onClick={() => handleApply(task._id)}
                        >
                          {slotsLeft === 0 ? "Slots Full" : "Claim / Apply"}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="my-tasks" className="space-y-3">
          {mySubmissions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-slate-500">
                You haven&apos;t claimed any Event Lifecycle tasks yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mySubmissions.map((sub) => (
                <Card key={sub._id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{sub.taskId?.title}</CardTitle>
                        <CardDescription className="text-xs">{sub.eventId?.title}</CardDescription>
                      </div>
                      <Badge className="capitalize">{sub.reviewStatus.replace("_", " ")}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    {sub.reviewFeedback && (
                      <p className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-amber-900">
                        Reviewer Feedback: {sub.reviewFeedback}
                      </p>
                    )}
                    {sub.reviewStatus === "approved" ? (
                      <div className="text-emerald-700 font-medium">
                        Earned {sub.hoursAwarded}h Service Hours & {sub.pointsAwarded} Excellence Points (Score:{" "}
                        {sub.finalScore}/100)
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        className="w-full gap-1.5"
                        onClick={() => setSubmitTask(sub)}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {sub.reviewStatus === "revision_required"
                          ? "Resubmit Deliverable"
                          : "Upload Deliverable"}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(submitTask)} onOpenChange={(o) => !o && setSubmitTask(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Submit Task Deliverable</DialogTitle>
            <DialogDescription>{submitTask?.taskId?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Upload Photo / Document</Label>
              <Input type="file" onChange={handleFileUpload} disabled={uploading} />
              {uploading && <p className="text-xs text-blue-600">Uploading...</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Or Paste Deliverable Link (Drive, Canva, Reel, Doc)</Label>
              <Input
                value={deliverableUrl}
                onChange={(e) => setDeliverableUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>Completion Notes</Label>
              <Textarea
                rows={3}
                value={submissionNote}
                onChange={(e) => setSubmissionNote(e.target.value)}
                placeholder="Summarize what you completed..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubmitTask(null)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitDeliverable} disabled={submitting || uploading}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Submit for Review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
