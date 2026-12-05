"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Award, Loader2, Sparkles, CheckCircle2, Download } from "lucide-react"
import { toast } from "sonner"

const CATEGORY_LABELS: Record<string, string> = {
  volunteer_of_month: "Volunteer of the Month",
  best_pre_event: "Best Pre-Event Contributor",
  best_execution: "Best Event-Day Execution",
  best_post_event: "Best Post-Event Chronicler",
  digital_ambassador: "Top Digital Ambassador",
  unit_of_month: "Best NSS Unit",
  rising_star: "Rising Star",
}

export default function AdminAwardsPage() {
  const now = new Date()
  const [monthKey, setMonthKey] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
  )
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [awards, setAwards] = useState<any[]>([])

  const loadAwards = async (mk: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/awards?monthKey=${mk}`)
      const data = await res.json()
      if (data.success) setAwards(data.awards || [])
    } catch {
      toast.error("Failed to load monthly awards")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAwards(monthKey)
  }, [monthKey])

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      const res = await fetch("/api/admin/awards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", monthKey }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message || "Generation failed")
        return
      }
      setAwards(data.awards || [])
      toast.success(data.message || "Nominations generated!")
    } catch {
      toast.error("Network error")
    } finally {
      setGenerating(false)
    }
  }

  const handlePublish = async (awardId: string) => {
    try {
      const res = await fetch("/api/admin/awards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", awardId, monthKey }),
      })
      const data = await res.json()
      if (data.success) {
        setAwards((prev) => prev.map((a) => (a._id === awardId ? data.award : a)))
        toast.success("Published to /spotlight Hall of Fame!")
      }
    } catch {
      toast.error("Failed to publish")
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Monthly Spotlight & Awards</h1>
          <p className="text-sm text-slate-600">
            Auto-compute weighted monthly scores (30+20+15+15+10+10) and publish winners to the Hall of Fame.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="w-full sm:w-40 bg-white"
          />
          <Button onClick={handleGenerate} disabled={generating} className="w-full sm:w-auto gap-1.5">
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
        </div>
      ) : awards.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No nominations generated yet for {monthKey}. Click Generate to run the scoring engine.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {awards.map((award) => (
            <Card key={award._id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-xs">
                    {CATEGORY_LABELS[award.category] || award.category}
                  </Badge>
                  <Badge variant={award.status === "published" ? "default" : "secondary"} className="capitalize">
                    {award.status}
                  </Badge>
                </div>
                <CardTitle className="text-lg pt-2 flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500 shrink-0" />
                  {award.winnerName}
                </CardTitle>
                <CardDescription className="text-xs">
                  Unit {award.unitNo || "1"} • {award.school || "GBU"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="bg-slate-50 rounded-lg p-3 space-y-1">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>Total Monthly Score</span>
                    <span>{award.scoreBreakdown?.totalScore || 0} / 100</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 text-slate-600 pt-1">
                    <span>Quality: {award.scoreBreakdown?.taskQuality || 0}/30</span>
                    <span>Timely: {award.scoreBreakdown?.timeliness || 0}/20</span>
                    <span>Events: {award.scoreBreakdown?.events || 0}/15</span>
                    <span>Leader: {award.scoreBreakdown?.leadership || 0}/15</span>
                    <span>Digital: {award.scoreBreakdown?.social || 0}/10</span>
                    <span>Initiative: {award.scoreBreakdown?.initiative || 0}/10</span>
                  </div>
                </div>

                {award.status === "published" ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
                      <CheckCircle2 className="w-4 h-4" />
                      Published
                    </div>
                    <a
                      href={`/api/public/spotlight/${award._id}/certificate`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                        <Download className="w-3 h-3" />
                        Certificate PDF
                      </Button>
                    </a>
                  </div>
                ) : (
                  <Button size="sm" className="w-full" onClick={() => handlePublish(award._id)}>
                    Approve & Publish
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
