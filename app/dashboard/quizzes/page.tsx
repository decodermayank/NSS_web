"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { HelpCircle, Clock, Users, ExternalLink, Trophy, Award } from "lucide-react"

type QuizCard = {
  id: string
  title: string
  slug: string
  description: string
  durationMins: number
  startTime: string
  endTime: string
  status: "active" | "completed"
  questionCount: number
  submittedCount: number
}

export default function VolunteerQuizzesPage() {
  const [quizzes, setQuizzes] = useState<QuizCard[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/quizzes")
      .then((r) => r.json())
      .then((j) => {
        if (j.success) setQuizzes(j.data || [])
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-blue-600" />
            NSS Quizzes & Assessments
          </h1>
          <p className="text-sm text-muted-foreground">
            Participate in active NSS quizzes, view live leaderboards, and earn verifiable certificates.
          </p>
        </div>

        <Link
          href="/certificates"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted"
        >
          <Award className="w-4 h-4 text-blue-600" />
          My Certificates
        </Link>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading quizzes...</div>
      ) : quizzes.length === 0 ? (
        <div className="bg-card border rounded-xl p-10 text-center text-muted-foreground text-sm">
          No active or completed quizzes available right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quizzes.map((q) => {
            const isOpen =
              q.status === "active" &&
              Date.now() >= new Date(q.startTime).getTime() &&
              Date.now() <= new Date(q.endTime).getTime()

            return (
              <div
                key={q.id}
                className="bg-card border rounded-xl p-5 flex flex-col justify-between space-y-4 shadow-sm"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full ${
                        isOpen
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {isOpen ? "Live Now" : q.status}
                    </span>
                    <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {q.durationMins} mins
                    </span>
                  </div>

                  <h2 className="font-semibold text-base line-clamp-1">{q.title}</h2>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {q.description || "Test your knowledge and earn a verified NSS certificate."}
                  </p>

                  <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                    <span>{q.questionCount} Questions</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {q.submittedCount} Participants
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t">
                  {isOpen && (
                    <Link
                      href={`/quiz/${q.slug}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                    >
                      Take Quiz <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                  <Link
                    href={`/quiz/${q.slug}/result`}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium hover:bg-muted"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-500" /> Leaderboard
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
