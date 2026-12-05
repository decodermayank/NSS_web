"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { Award, Download, Sparkles, Trophy, X } from "lucide-react"
import { Button } from "@/components/ui/button"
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

export default function SpotlightBanner() {
  const { data: session } = useSession()
  const userId = (session?.user as any)?.id
  const [latestAwards, setLatestAwards] = useState<any[]>([])
  const [latestMonth, setLatestMonth] = useState<string>("")
  const [winnerAward, setWinnerAward] = useState<any | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/public/spotlight")
        const data = await res.json()
        if (!data.success || !Array.isArray(data.awards) || data.awards.length === 0) return

        const topMonth = data.awards[0].monthKey
        const monthAwards = data.awards.filter((a: any) => a.monthKey === topMonth)
        setLatestMonth(topMonth)
        setLatestAwards(monthAwards)

        if (userId) {
          const myWin = monthAwards.find(
            (a: any) => a.winnerId && a.winnerId.toString() === userId.toString(),
          )
          if (myWin) {
            const seenKey = `nss_spotlight_seen_${myWin.monthKey}_${myWin._id}`
            if (!localStorage.getItem(seenKey)) {
              setWinnerAward(myWin)
            }
          }
        }
      } catch {
        // silent
      }
    }
    load()
  }, [userId])

  const dismissWinnerModal = () => {
    if (winnerAward) {
      localStorage.setItem(`nss_spotlight_seen_${winnerAward.monthKey}_${winnerAward._id}`, "1")
    }
    setWinnerAward(null)
  }

  if (latestAwards.length === 0) return null

  return (
    <>
      {/* Dashboard Banner visible to every volunteer */}
      <div className="rounded-2xl bg-gradient-to-r from-amber-50/95 via-card to-blue-50/80 dark:from-amber-950/25 dark:via-card dark:to-blue-950/25 text-foreground p-4 sm:p-5 shadow-xs border border-amber-200/80 dark:border-amber-800/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                <span>Monthly Spotlight • {formatMonthKey(latestMonth)}</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-foreground leading-snug break-words">
                {latestAwards[0]?.winnerName} — {CATEGORY_LABELS[latestAwards[0]?.category] || "Spotlight Winner"}
              </p>
              <p className="text-xs text-muted-foreground">
                {latestAwards.length} {latestAwards.length === 1 ? "volunteer" : "volunteers"} recognized this month across NSS GBU.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link href="/spotlight">
              <Button size="sm" className="text-xs gap-1.5 shadow-xs">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                View Hall of Fame
              </Button>
            </Link>
            <Link href="/dashboard/opportunities">
              <Button size="sm" variant="outline" className="text-xs bg-background/80 hover:bg-muted">
                Explore Tasks
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* First-login celebration popup for Spotlight Winners */}
      {winnerAward && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-xl relative">
            <button
              onClick={dismissWinnerModal}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <Award className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Congratulations, Spotlight Winner!
              </p>
              <h3 className="text-xl font-bold text-slate-900">
                {CATEGORY_LABELS[winnerAward.category] || "Monthly Spotlight"}
              </h3>
              <p className="text-xs text-slate-500">
                {formatMonthKey(winnerAward.monthKey)} • Score {winnerAward.scoreBreakdown?.totalScore || 0}/100
              </p>
            </div>
            <p className="text-sm text-slate-600">
              {winnerAward.citation || "Thank you for your exemplary dedication and service to NSS GBU!"}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <a
                href={`/api/public/spotlight/${winnerAward._id}/certificate`}
                target="_blank"
                rel="noreferrer"
                className="flex-1"
              >
                <Button className="w-full gap-1.5">
                  <Download className="w-4 h-4" />
                  Download Certificate
                </Button>
              </a>
              <Button variant="outline" onClick={dismissWinnerModal}>
                Continue
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
