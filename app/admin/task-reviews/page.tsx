"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, ExternalLink, CheckCircle2, RotateCcw, XCircle, Star } from "lucide-react"
import { toast } from "sonner"

export default function AdminTaskReviewsPage() {
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState("pending_review")
  const [submissions, setSubmissions] = useState<any[]>([])
  const [weights, setWeights] = useState({
    completion: 30,
    timeliness: 20,
    quality: 25,
    initiative: 15,
    teamwork: 10,
  })

  const [selected, setSelected] = useState<any | null>(null)
  const [scores, setScores] = useState({
    completion: 85,
    timeliness: 90,
    quality: 85,
    initiative: 80,
    teamwork: 85,
  })
  const [feedback, setFeedback] = useState("")
  const [extensionApproved, setExtensionApproved] = useState(false)
  const [saving, setSaving] = useState(false)

  const loadQueue = async (filter: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/task-reviews?status=${filter}`)
      const data = await res.json()
      if (data.success) {
        setSubmissions(data.submissions || [])
        if (data.rubricWeights) setWeights(data.rubricWeights)
      }
    } catch {
      toast.error("Failed to load review queue")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadQueue(statusFilter)
  }, [statusFilter])

  const openEvaluate = (sub: any) => {
    setSelected(sub)
    setScores(
      sub.rubricScores || {
        completion: 85,
        timeliness: sub.isLate ? 60 : 95,
        quality: 85,
        initiative: 80,
        teamwork: 85,
      },
    )
    setFeedback(sub.reviewFeedback || "")
    setExtensionApproved(Boolean(sub.extensionApproved))
  }

  const liveFinalScore = Math.round(
    (scores.completion * weights.completion +
      scores.timeliness * weights.timeliness +
      scores.quality * weights.quality +
      scores.initiative * weights.initiative +
      scores.teamwork * weights.teamwork) /
      100,
  )

  const handleEvaluate = async (reviewStatus: "approved" | "revision_required" | "rejected") => {
    if (!selected) return
    setSaving(true)
    try {
      const res = await fetch("/api/admin/task-reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: selected._id,
          action: "evaluate",
          rubricScores: scores,
          reviewStatus,
          reviewFeedback: feedback,
          extensionApproved,
        }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Failed to save evaluation")
        return
      }
      toast.success(
        reviewStatus === "approved"
          ? `Approved (${liveFinalScore}/100) — Dual Credits awarded!`
          : `Marked as ${reviewStatus.replace("_", " ")}`,
      )
      setSelected(null)
      await loadQueue(statusFilter)
    } catch {
      toast.error("Network error evaluating submission")
    } finally {
      setSaving(false)
    }
  }

  const handleApplicationDecision = async (submissionId: string, approve: boolean) => {
    try {
      const res = await fetch("/api/admin/task-reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId,
          action: approve ? "approve_application" : "reject_application",
        }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success(approve ? "Volunteer assigned" : "Application rejected")
        await loadQueue(statusFilter)
      } else {
        toast.error(data.message || "Action failed")
      }
    } catch {
      toast.error("Network error")
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">100-Point Task Review Queue</h1>
        <p className="text-sm text-slate-600">
          Review volunteer deliverables using the weighted rubric to award verified Service Hours & Excellence Points.
        </p>
      </div>

      <Tabs value={statusFilter} onValueChange={setStatusFilter}>
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto max-w-xl gap-1">
          <TabsTrigger value="pending_review" className="text-xs sm:text-sm">Pending</TabsTrigger>
          <TabsTrigger value="applied" className="text-xs sm:text-sm">Applications</TabsTrigger>
          <TabsTrigger value="approved" className="text-xs sm:text-sm">Approved</TabsTrigger>
          <TabsTrigger value="all" className="text-xs sm:text-sm">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
        </div>
      ) : submissions.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            No task submissions found in this queue.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {submissions.map((sub) => (
            <Card key={sub._id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{sub.taskId?.title || "Task"}</CardTitle>
                    <CardDescription className="text-xs">
                      {sub.eventId?.title} • Volunteer: {sub.volunteerId?.name} ({sub.volunteerId?.rollNo || "NSS"})
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      sub.reviewStatus === "approved"
                        ? "default"
                        : sub.reviewStatus === "pending_review"
                          ? "secondary"
                          : "outline"
                    }
                    className="capitalize"
                  >
                    {sub.reviewStatus.replace("_", " ")}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {sub.submissionNote && (
                  <p className="bg-slate-50 rounded-lg p-2.5 text-slate-700">{sub.submissionNote}</p>
                )}

                {sub.deliverables?.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="font-medium text-slate-700">Deliverables:</p>
                    <div className="flex flex-wrap gap-2">
                      {sub.deliverables.map((d: any, idx: number) => (
                        <a
                          key={idx}
                          href={d.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border bg-white hover:bg-slate-50 text-blue-600"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {d.label || d.type}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t">
                  <div className="text-slate-600">
                    Reward: <strong>{sub.taskId?.serviceHours || 0}h</strong> /{" "}
                    <strong>{sub.taskId?.excellencePoints || 0} pts</strong>
                    {sub.finalScore !== undefined && (
                      <span className="ml-2 text-indigo-600 font-semibold">• Score: {sub.finalScore}/100</span>
                    )}
                  </div>

                  {sub.applicationStatus === "applied" ? (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleApplicationDecision(sub._id, true)}>
                        Assign
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleApplicationDecision(sub._id, false)}
                      >
                        Reject
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" onClick={() => openEvaluate(sub)} className="gap-1.5">
                      <Star className="w-3.5 h-3.5" />
                      Evaluate
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>100-Point Rubric Evaluation</DialogTitle>
            <DialogDescription>
              {selected?.taskId?.title} — {selected?.volunteerId?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="flex items-center justify-between bg-indigo-50 border border-indigo-100 rounded-xl p-3">
              <span className="text-sm font-medium text-indigo-900">Calculated Weighted Score</span>
              <span className="text-xl font-bold text-indigo-700">{liveFinalScore} / 100</span>
            </div>

            {(
              [
                ["completion", `Completion (${weights.completion}%)`],
                ["timeliness", `Timeliness (${weights.timeliness}%)`],
                ["quality", `Quality (${weights.quality}%)`],
                ["initiative", `Initiative (${weights.initiative}%)`],
                ["teamwork", `Teamwork (${weights.teamwork}%)`],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-4">
                <Label className="text-sm">{label}</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  className="w-24 text-right"
                  value={scores[key]}
                  onChange={(e) =>
                    setScores({
                      ...scores,
                      [key]: Math.min(100, Math.max(0, Number(e.target.value || 0))),
                    })
                  }
                />
              </div>
            ))}

            {selected?.isLate && (
              <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 p-3">
                <div>
                  <p className="text-sm font-medium text-amber-900">Late Submission Detected</p>
                  <p className="text-xs text-amber-700">Grant deadline grace exception?</p>
                </div>
                <Switch checked={extensionApproved} onCheckedChange={setExtensionApproved} />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Reviewer Feedback</Label>
              <Textarea
                rows={2}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Constructive feedback for the volunteer..."
              />
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => handleEvaluate("rejected")}
              className="text-red-600 gap-1"
            >
              <XCircle className="w-4 h-4" />
              Reject
            </Button>
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => handleEvaluate("revision_required")}
              className="gap-1"
            >
              <RotateCcw className="w-4 h-4" />
              Request Revision
            </Button>
            <Button disabled={saving} onClick={() => handleEvaluate("approved")} className="gap-1">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Approve & Credit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
