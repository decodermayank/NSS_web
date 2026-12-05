"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sparkles, Award, ArrowLeft, Loader2, Trophy, Download } from "lucide-react"
import { formatMonthKey } from "@/lib/gamification"

const CATEGORY_LABELS: Record<string, string> = {
  volunteer_of_month: "Volunteer of the Month",
  best_pre_event: "Best Pre-Event Contributor",
  best_execution: "Best Event-Day Execution",
  best_post_event: "Best Post-Event Chronicler",
  digital_ambassador: "Top Digital Ambassador",
  unit_of_month: "Best NSS Unit",
  rising_star: "Rising Star",
}

export default function SpotlightPage() {
  const { data: session } = useSession()
  const currentUser = session?.user as any
  const [loading, setLoading] = useState(true)
  const [awards, setAwards] = useState<any[]>([])

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/public/spotlight")
        const data = await res.json()
        if (data.success) setAwards(data.awards || [])
      } catch {
        // silent
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const grouped = awards.reduce<Record<string, any[]>>((acc, a) => {
    acc[a.monthKey] = acc[a.monthKey] || []
    acc[a.monthKey].push(a)
    return acc
  }, {})

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link href="/events-and-quizzes" className="text-slate-600 hover:text-slate-900" title="Back to Events & Quizzes">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <Sparkles className="w-6 h-6 text-indigo-600" />
            <div>
              <h1 className="font-bold text-sm sm:text-base text-slate-900">NSS Monthly Spotlight</h1>
              <p className="text-[11px] text-slate-500">Hall of Fame • GBU</p>
            </div>
          </div>
          <Link href="/leaderboard">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              Leaderboard
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="bg-gradient-to-r from-indigo-900 to-purple-900 text-white rounded-2xl p-6">
          <h2 className="text-2xl font-bold">Hall of Fame & Excellence Recognition</h2>
          <p className="text-sm text-indigo-100 mt-1">
            Celebrating volunteers who lead with dedication across Pre-Event planning, Ground Execution, Documentation, and Digital Outreach.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
          </div>
        ) : awards.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center text-sm text-slate-500">
              Monthly Spotlight winners will appear here once published by the Programme Officer.
            </CardContent>
          </Card>
        ) : (
          Object.entries(grouped).map(([monthKey, items]) => (
            <section key={monthKey} className="space-y-3">
              <h3 className="text-lg font-bold text-slate-900">{formatMonthKey(monthKey)}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((award) => (
                  <Card key={award._id} className="border-indigo-100 bg-white">
                    <CardHeader className="pb-2">
                      <Badge className="w-fit bg-indigo-50 text-indigo-700 border-indigo-200">
                        {CATEGORY_LABELS[award.category] || award.category}
                      </Badge>
                      <CardTitle className="text-lg pt-2 flex items-center gap-2">
                        <Award className="w-5 h-5 text-amber-500 shrink-0" />
                        {award.winnerName}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Unit {award.unitNo || "1"} • {award.school || "GBU"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="text-xs text-slate-600 space-y-3">
                      <p>{award.citation}</p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-semibold text-indigo-700">
                          Score: {award.scoreBreakdown?.totalScore || 0} / 100
                        </span>
                        {(currentUser?.role === "admin" ||
                          currentUser?.role === "sub-admin" ||
                          (currentUser?.id && award.winnerId?.toString() === currentUser.id.toString())) && (
                          <a
                            href={`/api/public/spotlight/${award._id}/certificate`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
                              <Download className="w-3 h-3" />
                              Certificate
                            </Button>
                          </a>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ))
        )}
      </main>
    </div>
  )
}
