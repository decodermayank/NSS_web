"use client"

import React, { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import {
  Plus,
  Trash2,
  Edit3,
  Copy,
  ExternalLink,
  Upload,
  CheckCircle2,
  BookOpen,
  Award,
  Save,
  X,
  FileSpreadsheet,
  Download,
  Trophy,
  AlertTriangle,
  Users,
  BarChart3,
  Clock,
  ArrowLeft,
  Search,
  FileText,
} from "lucide-react"
import { toast } from "sonner"
import { buildExcelCsv, parseCsvRows } from "@/lib/csvUtils"

type QuestionDraft = {
  _id?: string
  questionText: string
  questionTextHi?: string
  optionA: string
  optionB: string
  optionC: string
  optionD: string
  optionAHi?: string
  optionBHi?: string
  optionCHi?: string
  optionDHi?: string
  correctOption: "a" | "b" | "c" | "d"
  points: number
}

type QuizRecord = {
  _id: string
  title: string
  slug: string
  description: string
  durationMins: number
  startTime: string
  endTime: string
  status: "draft" | "active" | "completed"
  regFields?: string[]
  lbSettings?: string[]
  shuffleQuestions: boolean
  shuffleOptions?: boolean
  preventDuplicateEmail?: boolean
  preventDuplicateMobile?: boolean
  questions: QuestionDraft[]
  certMode: "instant" | "after_end" | "manual" | "disabled"
  certCriteriaType: "percentage" | "score" | "participation"
  certMinPercentage: number
  certMinScore: number
  certTitle: string
  certPrefix: string
  certShowScore: boolean
  totalAttempts?: number
  submittedCount?: number
}

type AttemptRow = {
  _id: string
  name: string
  rollNo: string
  college: string
  email: string
  mobile: string
  preferredLanguage: string
  participantType: "nss_volunteer" | "external"
  nssUnit: string
  score: number
  totalPoints: number
  percentage: number
  timeTaken: number
  focusLosses: number
  status: "started" | "submitted"
  startTime: string
  submitTime?: string
  isDuplicate: boolean
}

type QuizKpis = {
  submissions: number
  avgScore: number
  topScore: number
  avgDurationSecs: number
  flaggedCount: number
  duplicateStudentsCount: number
}

function formatDuration(secs: number) {
  const m = Math.floor((secs || 0) / 60)
  const s = (secs || 0) % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

const REG_FIELD_OPTIONS = [
  { id: "name", label: "Name" },
  { id: "email", label: "Email" },
  { id: "mobile", label: "Mobile (10-digit)" },
  { id: "rollNo", label: "Roll No" },
  { id: "college", label: "College" },
  { id: "preferredLanguage", label: "Language (EN/HI)" },
]

const LB_COL_OPTIONS = [
  { id: "rank", label: "Rank" },
  { id: "name", label: "Name" },
  { id: "college", label: "College" },
  { id: "score", label: "Score" },
  { id: "time", label: "Time Taken" },
]

const emptyQuestion = (): QuestionDraft => ({
  questionText: "",
  questionTextHi: "",
  optionA: "",
  optionB: "",
  optionC: "",
  optionD: "",
  optionAHi: "",
  optionBHi: "",
  optionCHi: "",
  optionDHi: "",
  correctOption: "a",
  points: 1,
})

function toLocalInput(iso?: string) {
  const d = iso ? new Date(iso) : new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`
}

export default function AdminQuizzesPage() {
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([])
  const [stats, setStats] = useState({
    totalQuizzes: 0,
    activeQuizzes: 0,
    totalAttempts: 0,
    totalCertificates: 0,
  })
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<QuizRecord | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [langTab, setLangTab] = useState<"en" | "hi">("en")

  // Leaderboard / Attempts Analytics view
  const [inspectQuiz, setInspectQuiz] = useState<{ _id: string; title: string } | null>(null)
  const [attempts, setAttempts] = useState<AttemptRow[]>([])
  const [kpis, setKpis] = useState<QuizKpis>({
    submissions: 0,
    avgScore: 0,
    topScore: 0,
    avgDurationSecs: 0,
    flaggedCount: 0,
    duplicateStudentsCount: 0,
  })
  const [attemptsTab, setAttemptsTab] = useState<"leaderboard" | "timeline" | "duplicates">(
    "leaderboard"
  )
  const [typeFilter, setTypeFilter] = useState<"all" | "nss_volunteer" | "external">("all")
  const [attemptSearch, setAttemptSearch] = useState("")
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [loadingAttempts, setLoadingAttempts] = useState(false)

  // Excel / CSV Bulk Import modal
  const [showImport, setShowImport] = useState(false)
  const [csvText, setCsvText] = useState(
    'Question EN,Option A,Option B,Option C,Option D,Correct(a-d),Points,Question HI,Option A HI,Option B HI,Option C HI,Option D HI\n"What does NSS stand for?","National Service Scheme","National Student Society","National Sports Scheme","None of these",a,1,"NSS का पूरा नाम क्या है?","राष्ट्रीय सेवा योजना","राष्ट्रीय छात्र समाज","राष्ट्रीय खेल योजना","इनमें से कोई नहीं"'
  )

  const loadQuizzes = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/quizzes")
      const json = await res.json()
      if (json.success) {
        setQuizzes(json.data || [])
        if (json.stats) setStats(json.stats)
      }
    } catch {
      toast.error("Failed to load quizzes")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadQuizzes()
  }, [])

  const loadAttempts = async (quizId: string) => {
    setLoadingAttempts(true)
    try {
      const res = await fetch(`/api/admin/quizzes/${quizId}/attempts`)
      const json = await res.json()
      if (json.success) {
        setAttempts(json.attempts || [])
        if (json.kpis) setKpis(json.kpis)
      }
    } catch {
      toast.error("Failed to load attempts")
    } finally {
      setLoadingAttempts(false)
    }
  }

  useEffect(() => {
    if (!inspectQuiz || !autoRefresh) return
    const timer = setInterval(() => {
      loadAttempts(inspectQuiz._id)
    }, 10000)
    return () => clearInterval(timer)
  }, [inspectQuiz, autoRefresh])

  const handleDeleteAttempt = async (attemptId: string) => {
    if (!inspectQuiz) return
    if (!confirm("Delete this attempt?")) return
    try {
      const res = await fetch(
        `/api/admin/quizzes/${inspectQuiz._id}/attempts?attemptId=${encodeURIComponent(attemptId)}`,
        { method: "DELETE" }
      )
      const json = await res.json()
      if (json.success) {
        toast.success("Attempt deleted")
        loadAttempts(inspectQuiz._id)
        loadQuizzes()
      } else {
        toast.error(json.message || "Delete failed")
      }
    } catch {
      toast.error("Delete failed")
    }
  }

  const openNewQuiz = () => {
    const now = new Date()
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    setIsCreating(true)
    setEditing({
      _id: "",
      title: "",
      slug: "",
      description: "",
      durationMins: 15,
      startTime: now.toISOString(),
      endTime: nextWeek.toISOString(),
      status: "draft",
      regFields: ["name", "rollNo", "mobile", "email", "college", "preferredLanguage"],
      lbSettings: ["rank", "name", "college", "time", "score"],
      shuffleQuestions: true,
      shuffleOptions: true,
      preventDuplicateEmail: true,
      preventDuplicateMobile: true,
      questions: [emptyQuestion()],
      certMode: "instant",
      certCriteriaType: "percentage",
      certMinPercentage: 50,
      certMinScore: 0,
      certTitle: "Certificate of Participation",
      certPrefix: "",
      certShowScore: false,
    })
  }

  const handleSaveQuiz = async () => {
    if (!editing) return
    if (!editing.title.trim()) {
      return toast.error("Quiz title is required")
    }
    const validQuestions = editing.questions.filter(
      (q) => q.questionText.trim() && q.optionA.trim() && q.optionB.trim()
    )
    if (validQuestions.length === 0) {
      return toast.error("Add at least 1 complete question")
    }

    setSaving(true)
    try {
      const payload = {
        ...editing,
        questions: validQuestions,
      }
      const res = await fetch(
        isCreating ? "/api/admin/quizzes" : `/api/admin/quizzes/${editing._id}`,
        {
          method: isCreating ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      )
      const json = await res.json()
      if (json.success) {
        toast.success(isCreating ? "Quiz created!" : "Quiz updated!")
        setEditing(null)
        setIsCreating(false)
        loadQuizzes()
      } else {
        toast.error(json.message || "Save failed")
      }
    } catch {
      toast.error("Save failed")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this quiz and all its attempts?")) return
    try {
      const res = await fetch(`/api/admin/quizzes/${id}`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) {
        toast.success("Quiz deleted")
        loadQuizzes()
      } else {
        toast.error(json.message || "Delete failed")
      }
    } catch {
      toast.error("Delete failed")
    }
  }

  const handleDownloadSampleCsv = () => {
    const csv = buildExcelCsv(
      [
        "Question EN",
        "Option A",
        "Option B",
        "Option C",
        "Option D",
        "Correct(a-d)",
        "Points",
        "Question HI",
        "Option A HI",
        "Option B HI",
        "Option C HI",
        "Option D HI",
      ],
      [
        [
          "What is the motto of NSS?",
          "Not Me But You",
          "Unity and Discipline",
          "Service Before Self",
          "Knowledge is Power",
          "a",
          1,
          "NSS का आदर्श वाक्य क्या है?",
          "मैं नहीं बल्कि आप",
          "एकता और अनुशासन",
          "स्वयं से पहले सेवा",
          "ज्ञान ही शक्ति है",
        ],
      ]
    )
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "nss-quiz-questions-template.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setCsvText(text)
    toast.success(`Loaded ${file.name}`)
  }

  const handleBulkCsvImport = () => {
    if (!editing) return
    const rows = parseCsvRows(csvText)
    const parsed: QuestionDraft[] = []

    for (let i = 0; i < rows.length; i++) {
      const cols = rows[i]
      if (i === 0 && cols[0]?.toLowerCase().includes("question")) continue
      if (cols.length < 6 || !cols[0]) continue
      const correct = (cols[5] || "a").toLowerCase().trim()
      parsed.push({
        questionText: cols[0],
        optionA: cols[1] || "-",
        optionB: cols[2] || "-",
        optionC: cols[3] || "-",
        optionD: cols[4] || "-",
        correctOption: ["a", "b", "c", "d"].includes(correct) ? (correct as any) : "a",
        points: Math.max(1, Number(cols[6] || 1) || 1),
        questionTextHi: cols[7] || "",
        optionAHi: cols[8] || "",
        optionBHi: cols[9] || "",
        optionCHi: cols[10] || "",
        optionDHi: cols[11] || "",
      })
    }

    if (parsed.length === 0) {
      return toast.error("No valid rows found. Download the sample Excel/CSV template to check format.")
    }

    setEditing({
      ...editing,
      questions: [...editing.questions.filter((q) => q.questionText.trim()), ...parsed],
    })
    setShowImport(false)
    toast.success(`Imported ${parsed.length} question(s)!`)
  }

  const toggleArrayField = (field: "regFields" | "lbSettings", val: string) => {
    if (!editing) return
    const current = editing[field] || []
    const next = current.includes(val)
      ? current.filter((x) => x !== val)
      : [...current, val]
    setEditing({ ...editing, [field]: next })
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-blue-600" />
            Quiz Studio
          </h1>
          <p className="text-sm text-muted-foreground">
            Create bilingual (EN/HI) quizzes, import/export Excel sheets, and configure certificates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/certificates"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-sm font-medium hover:bg-muted"
          >
            <Award className="w-4 h-4 text-blue-600" />
            Certificate Designer
          </Link>
          <button
            onClick={openNewQuiz}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" />
            New Quiz
          </button>
        </div>
      </div>

      {/* Quiz List */}
      {!editing && !inspectQuiz && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-card border rounded-xl p-4">
              <p className="text-xs text-muted-foreground">Total Quizzes</p>
              <p className="text-2xl font-bold mt-1">{stats.totalQuizzes}</p>
            </div>
            <div className="bg-card border rounded-xl p-4">
              <p className="text-xs text-muted-foreground">Active (Live)</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.activeQuizzes}</p>
            </div>
            <div className="bg-card border rounded-xl p-4">
              <p className="text-xs text-muted-foreground">Total Attempts</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{stats.totalAttempts}</p>
            </div>
            <div className="bg-card border rounded-xl p-4">
              <p className="text-xs text-muted-foreground">Certificates Issued</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{stats.totalCertificates}</p>
            </div>
          </div>

          <div className="bg-card border rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b flex items-center justify-between">
              <h2 className="font-bold text-base">Quiz Dashboard</h2>
              <button
                onClick={openNewQuiz}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" /> CREATE QUIZ COMPETITION
              </button>
            </div>

            {loading ? (
              <div className="py-12 text-center text-muted-foreground text-sm">
                Loading quizzes...
              </div>
            ) : quizzes.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-muted-foreground text-sm">No quizzes created yet.</p>
                <button
                  onClick={openNewQuiz}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium"
                >
                  Create First Quiz
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50/70 dark:bg-muted/30 text-left text-[11px] uppercase text-muted-foreground">
                      <th className="py-3 px-4">Quiz Title</th>
                      <th className="py-3 px-3">Slug</th>
                      <th className="py-3 px-3 text-center">Questions</th>
                      <th className="py-3 px-3 text-center">Timer</th>
                      <th className="py-3 px-3">Start Time</th>
                      <th className="py-3 px-3">Close Time</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-center">Attempts</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quizzes.map((q) => {
                      const certLabel =
                        q.certMode === "disabled"
                          ? "Cert: Disabled"
                          : q.certCriteriaType === "participation"
                            ? "Cert: Participation"
                            : q.certCriteriaType === "score"
                              ? `Cert ≥ ${q.certMinScore} pts`
                              : `Cert ≥ ${q.certMinPercentage}%`

                      return (
                        <tr key={q._id} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-sm">{q.title}</div>
                            <span
                              className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded ${
                                q.certMode === "disabled"
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              }`}
                            >
                              {q.certMode !== "disabled" ? "⚡ " : ""}
                              {certLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-xs font-mono text-muted-foreground">
                            <div className="flex items-center gap-1.5">
                              <span className="max-w-[140px] truncate">{q.slug}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(
                                    `${window.location.origin}/quiz/${q.slug}`
                                  )
                                  toast.success("Quiz link copied!")
                                }}
                                title="Copy public quiz URL"
                                className="p-1 rounded hover:bg-muted text-slate-500"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                              <Link
                                href={`/quiz/${q.slug}`}
                                target="_blank"
                                className="p-1 rounded hover:bg-muted text-slate-500"
                                title="Open public quiz"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-center font-semibold">
                            {q.questions?.length || 0}
                          </td>
                          <td className="py-3.5 px-3 text-center text-xs">
                            {q.durationMins} mins
                          </td>
                          <td className="py-3.5 px-3 text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(q.startTime).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3.5 px-3 text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(q.endTime).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold capitalize ${
                                q.status === "active"
                                  ? "text-emerald-600"
                                  : q.status === "completed"
                                    ? "text-rose-600"
                                    : "text-amber-600"
                              }`}
                            >
                              • {q.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-center font-semibold">
                            {q.submittedCount || 0}/{q.totalAttempts || 0}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2 text-[11px] font-semibold">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectQuiz({ _id: q._id, title: q.title })
                                setAttemptsTab("leaderboard")
                                setTypeFilter("all")
                                setAttemptSearch("")
                                loadAttempts(q._id)
                              }}
                              className="text-emerald-700 hover:underline"
                            >
                              LEADERBOARD
                            </button>
                            <a
                              href={`/api/admin/quizzes/${q._id}/questions-pdf`}
                              className="text-slate-700 hover:underline"
                            >
                              PDF QS
                            </a>
                            <Link
                              href={`/admin/certificates?quizId=${q._id}`}
                              className="text-blue-700 hover:underline"
                            >
                              CERTS
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setIsCreating(false)
                                setEditing({
                                  ...q,
                                  regFields: q.regFields || [
                                    "name",
                                    "rollNo",
                                    "mobile",
                                    "email",
                                    "college",
                                    "preferredLanguage",
                                  ],
                                  lbSettings: q.lbSettings || [
                                    "rank",
                                    "name",
                                    "college",
                                    "score",
                                    "time",
                                  ],
                                })
                              }}
                              className="text-indigo-600 hover:underline"
                            >
                              EDIT
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(q._id)}
                              className="text-red-600 hover:underline"
                            >
                              DEL
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Leaderboard / Attempts Analytics View */}
      {!editing && inspectQuiz && (() => {
        const searchLower = attemptSearch.trim().toLowerCase()
        let filtered = attempts.filter((a) => {
          if (typeFilter !== "all" && a.participantType !== typeFilter) return false
          if (attemptsTab === "leaderboard" && a.status !== "submitted") return false
          if (attemptsTab === "duplicates" && !a.isDuplicate) return false
          if (searchLower) {
            const hay = `${a.name} ${a.rollNo} ${a.college} ${a.email} ${a.mobile}`.toLowerCase()
            if (!hay.includes(searchLower)) return false
          }
          return true
        })

        if (attemptsTab === "timeline") {
          filtered = [...filtered].sort(
            (a, b) =>
              new Date(b.submitTime || b.startTime).getTime() -
              new Date(a.submitTime || a.startTime).getTime()
          )
        }

        return (
          <div className="space-y-5">
            {/* 6 KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-slate-100 text-slate-600">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">Submissions</p>
                  <p className="text-xl font-bold">{kpis.submissions}</p>
                </div>
              </div>
              <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">Avg Score</p>
                  <p className="text-xl font-bold">{kpis.avgScore} pts</p>
                </div>
              </div>
              <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">Top Score</p>
                  <p className="text-xl font-bold">{kpis.topScore} pts</p>
                </div>
              </div>
              <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">Avg Duration</p>
                  <p className="text-xl font-bold">{formatDuration(kpis.avgDurationSecs)}</p>
                </div>
              </div>
              <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-red-50 text-red-600">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">Flagged (&gt;2)</p>
                  <p className="text-xl font-bold text-red-600">{kpis.flaggedCount}</p>
                </div>
              </div>
              <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-orange-50 text-orange-600">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-muted-foreground">Duplicates</p>
                  <p className="text-xl font-bold">{kpis.duplicateStudentsCount}</p>
                </div>
              </div>
            </div>

            {/* Leaderboard / Attempts Card */}
            <div className="bg-card border rounded-2xl p-5 space-y-4 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Leaderboard / Attempts</h2>
                  <p className="text-xs text-muted-foreground">Quiz: {inspectQuiz.title}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoRefresh}
                      onChange={(e) => setAutoRefresh(e.target.checked)}
                    />
                    <span>AUTO-REFRESH (10S)</span>
                  </label>
                  <a
                    href={`/api/admin/quizzes/${inspectQuiz._id}/export`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    <Download className="w-3.5 h-3.5" /> EXPORT CSV
                  </a>
                  <a
                    href={`/api/admin/quizzes/${inspectQuiz._id}/export-pdf`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:opacity-90"
                  >
                    <FileText className="w-3.5 h-3.5" /> EXPORT PDF
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoRefresh(false)
                      setInspectQuiz(null)
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:bg-muted"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> BACK
                  </button>
                </div>
              </div>

              {/* Tabs, NSS Filter & Search */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b pb-3">
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setAttemptsTab("leaderboard")}
                    className={`px-3 py-1.5 rounded-lg ${
                      attemptsTab === "leaderboard"
                        ? "bg-blue-600 text-white"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    LIVE LEADERBOARD STANDING
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttemptsTab("timeline")}
                    className={`px-3 py-1.5 rounded-lg ${
                      attemptsTab === "timeline"
                        ? "bg-blue-600 text-white"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    SUBMISSION ORDER (TIMELINE)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttemptsTab("duplicates")}
                    className={`px-3 py-1.5 rounded-lg ${
                      attemptsTab === "duplicates"
                        ? "bg-blue-600 text-white"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    DUPLICATE ATTEMPTS ({kpis.duplicateStudentsCount})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as any)}
                    className="border rounded-lg px-2.5 py-1.5 text-xs bg-background"
                  >
                    <option value="all">All Participants</option>
                    <option value="nss_volunteer">NSS Volunteers Only</option>
                    <option value="external">Non-NSS / External Only</option>
                  </select>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-muted-foreground" />
                    <input
                      value={attemptSearch}
                      onChange={(e) => setAttemptSearch(e.target.value)}
                      placeholder="Search name, roll, college, email..."
                      className="pl-8 pr-3 py-1.5 border rounded-lg text-xs bg-background w-56"
                    />
                  </div>
                </div>
              </div>

              {/* Attempts Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-[11px] uppercase text-muted-foreground">
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 pr-3">Participant Name</th>
                      <th className="py-2 pr-3">Roll No</th>
                      <th className="py-2 pr-3">College</th>
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Mobile</th>
                      <th className="py-2 pr-3">Time Taken</th>
                      <th className="py-2 pr-3">Score</th>
                      <th className="py-2 pr-3">Anti-Cheat</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingAttempts && filtered.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-8 text-center text-muted-foreground text-xs">
                          Loading attempts...
                        </td>
                      </tr>
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-8 text-center text-muted-foreground text-xs">
                          No matching attempts found.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((a, idx) => (
                        <tr key={a._id} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="py-3 pr-3 font-bold whitespace-nowrap">
                            {attemptsTab === "leaderboard" ? (
                              idx === 0 ? "🥇 1" : idx === 1 ? "🥈 2" : idx === 2 ? "🥉 3" : idx + 1
                            ) : (
                              idx + 1
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-semibold">{a.name}</div>
                            <span
                              className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded mt-0.5 ${
                                a.participantType === "nss_volunteer"
                                  ? "bg-blue-100 text-blue-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {a.participantType === "nss_volunteer"
                                ? `NSS${a.nssUnit ? ` · ${a.nssUnit}` : ""}`
                                : "External"}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-xs">{a.rollNo || "-"}</td>
                          <td className="py-3 pr-3 text-xs max-w-[150px] truncate">{a.college}</td>
                          <td className="py-3 pr-3 text-xs">{a.email}</td>
                          <td className="py-3 pr-3 text-xs font-mono">{a.mobile}</td>
                          <td className="py-3 pr-3 text-xs font-mono whitespace-nowrap">
                            {formatDuration(a.timeTaken)}
                          </td>
                          <td className="py-3 pr-3 font-bold text-blue-600 whitespace-nowrap">
                            {a.score} pts
                          </td>
                          <td className="py-3 pr-3">
                            {a.focusLosses > 2 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-semibold whitespace-nowrap">
                                <AlertTriangle className="w-3 h-3" /> {a.focusLosses} losses
                              </span>
                            ) : a.focusLosses > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-medium whitespace-nowrap">
                                {a.focusLosses} losses
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">0</span>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`text-[11px] font-semibold uppercase ${
                                a.status === "submitted" ? "text-emerald-600" : "text-amber-600"
                              }`}
                            >
                              {a.status}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteAttempt(a._id)}
                              className="text-xs font-semibold text-red-600 hover:underline"
                            >
                              DELETE
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Create / Edit Builder */}
      {editing && (
        <div className="bg-card border rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b pb-4">
            <h2 className="text-lg font-bold">
              {isCreating ? "Create New Quiz" : `Edit: ${editing.title}`}
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setEditing(null)
                  setIsCreating(false)
                }}
                className="px-3 py-1.5 rounded-lg border text-sm hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveQuiz}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Quiz"}
              </button>
            </div>
          </div>

          {/* Basic Settings */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Quiz Title *</label>
              <input
                maxLength={255}
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="e.g. NSS Constitution & Awareness Quiz 2026"
                className="w-full border rounded-lg px-3 py-2 mt-1 bg-background"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Status</label>
              <select
                value={editing.status}
                onChange={(e) =>
                  setEditing({ ...editing, status: e.target.value as any })
                }
                className="w-full border rounded-lg px-3 py-2 mt-1 bg-background"
              >
                <option value="draft">Draft</option>
                <option value="active">Active (Live)</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Duration (Mins)</label>
              <input
                type="number"
                min={1}
                max={300}
                value={editing.durationMins}
                onChange={(e) =>
                  setEditing({ ...editing, durationMins: Number(e.target.value) })
                }
                className="w-full border rounded-lg px-3 py-2 mt-1 bg-background"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Start Time</label>
              <input
                type="datetime-local"
                value={toLocalInput(editing.startTime)}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    startTime: new Date(e.target.value).toISOString(),
                  })
                }
                className="w-full border rounded-lg px-3 py-2 mt-1 bg-background"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">End Time</label>
              <input
                type="datetime-local"
                value={toLocalInput(editing.endTime)}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    endTime: new Date(e.target.value).toISOString(),
                  })
                }
                className="w-full border rounded-lg px-3 py-2 mt-1 bg-background"
              />
            </div>

            <div className="md:col-span-3">
              <label className="text-xs font-medium text-muted-foreground">Description</label>
              <textarea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full border rounded-lg px-3 py-2 mt-1 bg-background"
              />
            </div>
          </div>

          {/* Registration Fields & Leaderboard Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border rounded-xl p-4 space-y-2">
              <p className="font-semibold text-sm">Participant Registration Fields</p>
              <div className="flex flex-wrap gap-3">
                {REG_FIELD_OPTIONS.map((f) => (
                  <label key={f.id} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={(editing.regFields || []).includes(f.id)}
                      onChange={() => toggleArrayField("regFields", f.id)}
                    />
                    <span>{f.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="border rounded-xl p-4 space-y-2">
              <p className="font-semibold text-sm">Public Leaderboard Columns</p>
              <div className="flex flex-wrap gap-3">
                {LB_COL_OPTIONS.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={(editing.lbSettings || []).includes(c.id)}
                      onChange={() => toggleArrayField("lbSettings", c.id)}
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Certificate Policy */}
          <div className="border rounded-xl p-4 bg-slate-50/50 dark:bg-muted/20 space-y-3">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Certificate Issuance Policy
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div>
                <label className="text-xs text-muted-foreground">Issuance Mode</label>
                <select
                  value={editing.certMode}
                  onChange={(e) =>
                    setEditing({ ...editing, certMode: e.target.value as any })
                  }
                  className="w-full border rounded px-2.5 py-1.5 mt-1 bg-background"
                >
                  <option value="instant">Instant on Submit</option>
                  <option value="after_end">After Quiz Ends</option>
                  <option value="manual">Manual Admin Issue</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Criteria</label>
                <select
                  value={editing.certCriteriaType}
                  onChange={(e) =>
                    setEditing({ ...editing, certCriteriaType: e.target.value as any })
                  }
                  className="w-full border rounded px-2.5 py-1.5 mt-1 bg-background"
                >
                  <option value="percentage">Min Percentage (%)</option>
                  <option value="score">Min Score</option>
                  <option value="participation">Participation (All)</option>
                </select>
              </div>
              {editing.certCriteriaType === "percentage" && (
                <div>
                  <label className="text-xs text-muted-foreground">Min % Required</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editing.certMinPercentage}
                    onChange={(e) =>
                      setEditing({ ...editing, certMinPercentage: Number(e.target.value) })
                    }
                    className="w-full border rounded px-2.5 py-1.5 mt-1 bg-background"
                  />
                </div>
              )}
              {editing.certCriteriaType === "score" && (
                <div>
                  <label className="text-xs text-muted-foreground">Min Score Required</label>
                  <input
                    type="number"
                    min={0}
                    value={editing.certMinScore}
                    onChange={(e) =>
                      setEditing({ ...editing, certMinScore: Number(e.target.value) })
                    }
                    className="w-full border rounded px-2.5 py-1.5 mt-1 bg-background"
                  />
                </div>
              )}
              <div>
                <label className="text-xs text-muted-foreground">Serial Prefix</label>
                <input
                  placeholder="e.g. NSS-QZ-2026-"
                  value={editing.certPrefix}
                  onChange={(e) => setEditing({ ...editing, certPrefix: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 mt-1 bg-background"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm pt-2 border-t">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.shuffleQuestions}
                  onChange={(e) =>
                    setEditing({ ...editing, shuffleQuestions: e.target.checked })
                  }
                />
                <span>Shuffle Questions</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.shuffleOptions !== false}
                  onChange={(e) =>
                    setEditing({ ...editing, shuffleOptions: e.target.checked })
                  }
                />
                <span>Shuffle Options (A–D)</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.preventDuplicateEmail !== false}
                  onChange={(e) =>
                    setEditing({ ...editing, preventDuplicateEmail: e.target.checked })
                  }
                />
                <span>Block Duplicate Email</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.preventDuplicateMobile !== false}
                  onChange={(e) =>
                    setEditing({ ...editing, preventDuplicateMobile: e.target.checked })
                  }
                />
                <span>Block Duplicate Mobile</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.certShowScore}
                  onChange={(e) =>
                    setEditing({ ...editing, certShowScore: e.target.checked })
                  }
                />
                <span>Show score on certificate</span>
              </label>
            </div>
          </div>

          {/* Questions Section */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h3 className="font-semibold">
                  Questions ({editing.questions.length})
                </h3>
                <div className="inline-flex rounded-lg border overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setLangTab("en")}
                    className={`px-3 py-1 ${
                      langTab === "en" ? "bg-blue-600 text-white" : "bg-background"
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLangTab("hi")}
                    className={`px-3 py-1 ${
                      langTab === "hi" ? "bg-blue-600 text-white" : "bg-background"
                    }`}
                  >
                    Hindi (हिन्दी)
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImport(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-muted"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Excel / CSV Import
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      questions: [...editing.questions, emptyQuestion()],
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Question
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {editing.questions.map((q, idx) => (
                <div key={idx} className="border rounded-xl p-4 space-y-3 bg-background">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-blue-600">Q{idx + 1}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          q.questionTextHi?.trim()
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {q.questionTextHi?.trim() ? "EN + HI" : "EN only"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="text-xs flex items-center gap-1">
                        Points:
                        <input
                          type="number"
                          min={1}
                          value={q.points}
                          onChange={(e) => {
                            const next = [...editing.questions]
                            next[idx] = { ...q, points: Number(e.target.value) || 1 }
                            setEditing({ ...editing, questions: next })
                          }}
                          className="w-14 border rounded px-1.5 py-0.5 text-xs"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            questions: editing.questions.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {langTab === "en" ? (
                    <>
                      <input
                        placeholder="Question text (English)"
                        value={q.questionText}
                        onChange={(e) => {
                          const next = [...editing.questions]
                          next[idx] = { ...q, questionText: e.target.value }
                          setEditing({ ...editing, questions: next })
                        }}
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                        {(["a", "b", "c", "d"] as const).map((opt) => {
                          const key = `option${opt.toUpperCase()}` as keyof QuestionDraft
                          return (
                            <div key={opt} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct-${idx}`}
                                checked={q.correctOption === opt}
                                onChange={() => {
                                  const next = [...editing.questions]
                                  next[idx] = { ...q, correctOption: opt }
                                  setEditing({ ...editing, questions: next })
                                }}
                              />
                              <input
                                placeholder={`Option ${opt.toUpperCase()}`}
                                value={(q[key] as string) || ""}
                                onChange={(e) => {
                                  const next = [...editing.questions]
                                  next[idx] = { ...q, [key]: e.target.value }
                                  setEditing({ ...editing, questions: next })
                                }}
                                className="flex-1 border rounded px-2.5 py-1.5 text-sm"
                              />
                            </div>
                          )
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <input
                        placeholder="Question text (Hindi / Devanagari)"
                        value={q.questionTextHi || ""}
                        onChange={(e) => {
                          const next = [...editing.questions]
                          next[idx] = { ...q, questionTextHi: e.target.value }
                          setEditing({ ...editing, questions: next })
                        }}
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                        {(["a", "b", "c", "d"] as const).map((opt) => {
                          const key = `option${opt.toUpperCase()}Hi` as keyof QuestionDraft
                          return (
                            <input
                              key={opt}
                              placeholder={`Option ${opt.toUpperCase()} (Hindi)`}
                              value={(q[key] as string) || ""}
                              onChange={(e) => {
                                const next = [...editing.questions]
                                next[idx] = { ...q, [key]: e.target.value }
                                setEditing({ ...editing, questions: next })
                              }}
                              className="border rounded px-2.5 py-1.5 text-sm"
                            />
                          )
                        })}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Excel / CSV Import Modal */}
      {showImport &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-[100]">
            <div className="bg-card border rounded-2xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                Excel / CSV Question Import (EN & HI)
              </h3>
              <button onClick={() => setShowImport(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-muted"
              >
                <Download className="w-3.5 h-3.5" /> Download Sample Excel/CSV Template
              </button>
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-muted">
                <Upload className="w-3.5 h-3.5" /> Upload .CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleCsvFileUpload}
                />
              </label>
            </div>

            <p className="text-xs text-muted-foreground">
              Columns: <code className="bg-muted px-1 rounded">Question EN, Option A, Option B, Option C, Option D, Correct(a-d), Points</code>{" "}
              (+ optional <code className="bg-muted px-1 rounded">Question HI, Option A HI, B HI, C HI, D HI</code>).
            </p>
            <textarea
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full border rounded-lg p-3 text-xs font-mono bg-background"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowImport(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkCsvImport}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium"
              >
                Import Questions
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  )
}
