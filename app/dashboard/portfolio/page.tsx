"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Award, Download, Loader2, Sparkles, CheckCircle2, Calendar } from "lucide-react"
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts"
import { toast } from "sonner"

export default function VolunteerPortfolioPage() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/volunteer/portfolio")
        const json = await res.json()
        if (json.success) setData(json)
      } catch {
        toast.error("Failed to load NSS portfolio")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
      </div>
    )
  }

  if (!data) return null

  const { profile, badges, approvedTasks, attendedEvents, monthlyTrend } = data
  const lp = profile.levelProgress

  return (
    <div className="p-3 sm:p-6 w-full max-w-6xl mx-auto min-w-0 overflow-x-hidden space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">My NSS Service Portfolio</h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Verified tasks, campus events, badges, and downloadable annual NSS portfolio.
          </p>
        </div>
        <a href="/api/volunteer/portfolio/pdf" target="_blank" rel="noreferrer" className="w-full sm:w-auto shrink-0">
          <Button className="w-full sm:w-auto gap-2">
            <Download className="w-4 h-4" />
            Download Portfolio PDF
          </Button>
        </a>
      </div>

      {/* XP & Level Card */}
      <Card className="bg-gradient-to-r from-slate-900 to-indigo-900 text-white overflow-hidden">
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <Badge className="bg-white/15 text-white border-white/20 mb-2">
                Level {lp.current.level} • {lp.current.name}
              </Badge>
              <h2 className="text-lg sm:text-xl font-bold truncate">{profile.name}</h2>
              <p className="text-xs text-slate-300 break-words">
                Unit {profile.unitNo} • {profile.school} {profile.rollNo ? `• ${profile.rollNo}` : ""}
              </p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <p className="text-2xl sm:text-3xl font-bold">{profile.totalPoints} pts</p>
              <p className="text-xs text-slate-300">{profile.xp} Total XP</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap justify-between gap-1 text-xs text-slate-200">
              <span>Level Progress</span>
              <span>
                {lp.next ? `${lp.xpToNext} XP to Lv.${lp.next.level} (${lp.next.name})` : "Max Level Reached!"}
              </span>
            </div>
            <Progress value={lp.progressPercent} className="h-2 bg-white/20" />
          </div>
        </CardContent>
      </Card>

      {/* Analytics + Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle className="text-base">Monthly Excellence Points Trend</CardTitle>
            <CardDescription>Last 6 active months</CardDescription>
          </CardHeader>
          <CardContent className="h-60 min-w-0">
            {monthlyTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Complete tasks or attend events to see your monthly chart.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrend}>
                  <XAxis dataKey="month" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="points" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Unlocked Badges ({badges.length})
            </CardTitle>
            <CardDescription>Automatically awarded from verified contributions.</CardDescription>
          </CardHeader>
          <CardContent>
            {badges.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No badges unlocked yet. Join an event or claim a task!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {badges.map((b: any) => (
                  <div key={b.id} className="flex items-start gap-2.5 rounded-xl border p-2.5 bg-slate-50">
                    <Award className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{b.name}</p>
                      <p className="text-[11px] text-slate-500">{b.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Verified History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Verified Lifecycle Tasks ({approvedTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-72 overflow-y-auto">
            {approvedTasks.length === 0 ? (
              <p className="text-xs text-slate-500">No approved lifecycle tasks yet.</p>
            ) : (
              approvedTasks.map((t: any) => (
                <div key={t._id} className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{t.taskId?.title}</p>
                    <p className="text-slate-500">{t.eventId?.title}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-emerald-700">+{t.hoursAwarded}h</p>
                    <p className="text-indigo-600">+{t.pointsAwarded} pts</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              Attended Campus Events ({attendedEvents.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-72 overflow-y-auto">
            {attendedEvents.length === 0 ? (
              <p className="text-xs text-slate-500">No QR-verified events yet.</p>
            ) : (
              attendedEvents.map((ev: any) => (
                <div key={ev._id} className="flex items-center justify-between rounded-lg border p-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{ev.eventId?.title}</p>
                    <p className="text-slate-500">
                      {ev.attendedAt ? new Date(ev.attendedAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <Badge variant="outline" className="capitalize">
                    {ev.volunteerDutyRole?.replace("_", " ") || "participant"}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
