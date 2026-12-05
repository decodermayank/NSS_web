"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Trophy, Medal, Award, ArrowLeft, Loader2, Users, Building2, Share2 } from "lucide-react"

export default function LeaderboardPage() {
  const [mode, setMode] = useState("individual")
  const [month, setMonth] = useState("all")
  const [loading, setLoading] = useState(true)
  const [rankings, setRankings] = useState<any[]>([])

  const now = new Date()
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/public/leaderboard?mode=${mode}&month=${month}`)
        const data = await res.json()
        if (data.success) setRankings(data.rankings || [])
        else setRankings([])
      } catch {
        setRankings([])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [mode, month])

  const isGroupMode = mode === "unit" || mode === "school"

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link href="/events-and-quizzes" className="text-slate-600 hover:text-slate-900" title="Back to Events & Quizzes">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <Trophy className="w-6 h-6 text-amber-500" />
            <div>
              <h1 className="font-bold text-sm sm:text-base text-slate-900">NSS Champions League</h1>
              <p className="text-[11px] text-slate-500">Gautam Buddha University</p>
            </div>
          </div>
          <Link href="/spotlight">
            <Button variant="outline" size="sm" className="text-xs">
              Monthly Spotlight
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "individual", label: "Individual", icon: Trophy },
              { id: "unit", label: "NSS Units", icon: Users },
              { id: "digital", label: "Digital Ambassadors", icon: Share2 },
              { id: "school", label: "Inter-School", icon: Building2 },
            ].map((tab) => {
              const Icon = tab.icon
              const active = mode === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                    active
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              )
            })}
          </div>

          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-full sm:w-44 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value={currentMonthKey}>This Month ({currentMonthKey})</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
          </div>
        ) : rankings.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center text-sm text-slate-500">
              No leaderboard entries yet for this filter. Participate in events or tasks to climb the board!
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Top 3 Podium */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {rankings.slice(0, 3).map((item, idx) => (
                <Card
                  key={item.userId || item.name}
                  className={
                    idx === 0
                      ? "border-amber-300 bg-gradient-to-br from-amber-50 to-white"
                      : idx === 1
                        ? "border-slate-300 bg-gradient-to-br from-slate-50 to-white"
                        : "border-orange-200 bg-gradient-to-br from-orange-50/60 to-white"
                  }
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="font-bold">
                        #{idx + 1}
                      </Badge>
                      <Medal
                        className={`w-5 h-5 ${
                          idx === 0 ? "text-amber-500" : idx === 1 ? "text-slate-400" : "text-orange-500"
                        }`}
                      />
                    </div>
                    <CardTitle className="text-base pt-1 truncate">{item.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs space-y-1">
                    <p className="text-2xl font-bold text-slate-900">{item.points} pts</p>
                    {isGroupMode ? (
                      <p className="text-slate-500">{item.members} active contributors</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <Badge variant="secondary">Lv.{item.level} {item.levelName}</Badge>
                        <Badge variant="outline">{item.badgesCount} badges</Badge>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Full Table/List */}
            <Card>
              <CardContent className="p-0 divide-y">
                {rankings.map((item, idx) => (
                  <div
                    key={item.userId || item.name}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 text-center font-bold text-slate-500">#{idx + 1}</span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {isGroupMode
                            ? `${item.members} members`
                            : `${item.school} • Unit ${item.unitNo} • Lv.${item.level} ${item.levelName}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Award className="w-4 h-4 text-amber-500" />
                      <span className="font-bold text-slate-900">{item.points}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}
