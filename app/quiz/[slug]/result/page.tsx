"use client"

import React, { Suspense, useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import Link from "next/link"
import { Award, Download, Share2, Trophy, Clock, CheckCircle2, XCircle, Hourglass, Globe, ArrowLeft } from "lucide-react"

type ResultData = {
  name: string
  college: string
  score: number
  totalPoints: number
  percentage: number
  timeTaken: number
  quizTitle: string
  quizSlug: string
  confirmationMsg?: string
  certState: "disabled" | "manual" | "waiting_end" | "not_qualified" | "qualified"
  certificate?: {
    certificateNumber: string
    downloadToken: string
    verifyUrl: string
    linkedInUrl: string
  } | null
}

type Standing = {
  rank: number
  name: string
  college: string
  participantType?: "nss_volunteer" | "external"
  nssUnit?: string
  score: number
  totalPoints: number
  percentage: number
  timeTaken: number
}

function ResultContent() {
  const params = useParams()
  const searchParams = useSearchParams()
  const slug = String(params?.slug || "")
  const attemptId = searchParams.get("attemptId") || ""

  const [result, setResult] = useState<ResultData | null>(null)
  const [standings, setStandings] = useState<Standing[]>([])
  const [lbSettings, setLbSettings] = useState<string[]>([
    "rank",
    "name",
    "college",
    "time",
    "score",
  ])
  const [loading, setLoading] = useState(true)
  const [lang, setLang] = useState<"en" | "hi">("en")

  useEffect(() => {
    const load = async () => {
      try {
        const [resResult, resLb] = await Promise.all([
          attemptId
            ? fetch(`/api/quiz/submit?attemptId=${encodeURIComponent(attemptId)}`).then((r) =>
                r.json()
              )
            : Promise.resolve(null),
          fetch(`/api/quiz/${encodeURIComponent(slug)}/leaderboard`).then((r) => r.json()),
        ])

        if (resResult?.success) setResult(resResult.result)
        if (resLb?.success) {
          setStandings(resLb.standings || [])
          if (Array.isArray(resLb.lbSettings)) setLbSettings(resLb.lbSettings)
        }
      } finally {
        setLoading(false)
      }
    }
    if (slug) load()
  }, [slug, attemptId])

  if (loading) {
    return <div className="p-10 text-center text-sm">Loading results...</div>
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-background py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/events-and-quizzes"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Events &amp; Quizzes
          </Link>
        </div>
        {result && (
          <div className="bg-card border rounded-2xl p-6 md:p-8 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-xs font-semibold uppercase text-blue-600">
                    {lang === "hi" ? "क्विज़ सबमिट हो गया" : "Quiz Submitted"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] hover:bg-muted"
                  >
                    <Globe className="w-3 h-3" /> {lang === "en" ? "EN / हिन्दी" : "हिन्दी / EN"}
                  </button>
                </div>
                <h1 className="text-2xl font-bold">{result.quizTitle}</h1>
                <p className="text-sm text-muted-foreground">
                  {lang === "hi" ? "प्रतिभागी" : "Participant"}: <strong>{result.name}</strong> ({result.college})
                </p>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-3xl font-extrabold text-blue-600">
                  {result.score} / {result.totalPoints}
                </div>
                <p className="text-xs text-muted-foreground">
                  {result.percentage}% · {result.timeTaken}s taken
                </p>
              </div>
            </div>

            {result.confirmationMsg && (
              <p className="text-sm bg-muted/50 p-3 rounded-lg">{result.confirmationMsg}</p>
            )}

            {/* Certificate Status Card */}
            <div className="border-t pt-4">
              {result.certState === "qualified" && result.certificate && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold text-sm">
                      <CheckCircle2 className="w-4 h-4" />{" "}
                      {lang === "hi" ? "प्रमाणपत्र जारी हो गया!" : "Certificate Issued!"}
                    </div>
                    <p className="text-xs font-mono text-muted-foreground">
                      ID: {result.certificate.certificateNumber}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`/api/certificate/download?token=${encodeURIComponent(
                        result.certificate.downloadToken
                      )}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                    >
                      <Download className="w-4 h-4" /> Download PDF
                    </a>
                    <a
                      href={result.certificate.linkedInUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A66C2] text-white text-sm font-medium"
                    >
                      <Share2 className="w-4 h-4" /> Add to LinkedIn
                    </a>
                    <Link
                      href={`/verify-certificate?id=${encodeURIComponent(
                        result.certificate.certificateNumber
                      )}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm bg-card"
                    >
                      <Award className="w-4 h-4" /> Verify
                    </Link>
                  </div>
                </div>
              )}

              {result.certState === "waiting_end" && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 text-amber-800 text-sm">
                  <Hourglass className="w-5 h-5 shrink-0" />
                  <span>
                    You qualified! Certificates will be unlocked once the quiz window ends.
                  </span>
                </div>
              )}

              {result.certState === "manual" && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-3 text-blue-800 text-sm">
                  <Award className="w-5 h-5 shrink-0" />
                  <span>Certificates for this quiz will be issued manually by the admin.</span>
                </div>
              )}

              {result.certState === "not_qualified" && (
                <div className="bg-slate-100 border rounded-xl p-4 flex items-center gap-3 text-slate-700 text-sm">
                  <XCircle className="w-5 h-5 shrink-0 text-slate-500" />
                  <span>Thank you for participating! Score did not meet the certificate threshold.</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Leaderboard */}
        <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              Leaderboard ({standings.length} Participants)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  {lbSettings.includes("rank") && <th className="py-2 pr-3">Rank</th>}
                  {lbSettings.includes("name") && <th className="py-2 pr-3">Name</th>}
                  {lbSettings.includes("college") && <th className="py-2 pr-3">College/Unit</th>}
                  {lbSettings.includes("score") && <th className="py-2 pr-3">Score</th>}
                  {lbSettings.includes("time") && (
                    <th className="py-2 text-right">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> Time
                      </span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {standings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-muted-foreground">
                      No submissions yet.
                    </td>
                  </tr>
                ) : (
                  standings.map((row) => (
                    <tr key={row.rank} className="border-b last:border-0">
                      {lbSettings.includes("rank") && (
                        <td className="py-2.5 pr-3 font-bold">#{row.rank}</td>
                      )}
                      {lbSettings.includes("name") && (
                        <td className="py-2.5 pr-3 font-medium">
                          <span>{row.name}</span>
                          {row.participantType === "nss_volunteer" && (
                            <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                              NSS{row.nssUnit ? ` · ${row.nssUnit}` : ""}
                            </span>
                          )}
                        </td>
                      )}
                      {lbSettings.includes("college") && (
                        <td className="py-2.5 pr-3 text-muted-foreground">{row.college}</td>
                      )}
                      {lbSettings.includes("score") && (
                        <td className="py-2.5 pr-3 font-semibold text-blue-600">
                          {row.score}/{row.totalPoints} ({row.percentage}%)
                        </td>
                      )}
                      {lbSettings.includes("time") && (
                        <td className="py-2.5 text-right font-mono text-xs">
                          {row.timeTaken}s
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function QuizResultPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm">Loading...</div>}>
      <ResultContent />
    </Suspense>
  )
}
