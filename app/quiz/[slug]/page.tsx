"use client"

import React, { useEffect, useState, useRef, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { Clock, AlertTriangle, CheckCircle2, Globe, Send, ShieldCheck, LogIn } from "lucide-react"
import { toast } from "sonner"

type QuizMeta = {
  id: string
  title: string
  slug: string
  description: string
  durationMins: number
  startTime: string
  endTime: string
  status: string
  regFields?: string[]
  questionCount?: number
}

type ShuffledQuestion = {
  id: string
  questionText: string
  questionTextHi?: string
  points: number
  options: Array<{ key: "a" | "b" | "c" | "d"; text: string; textHi?: string }>
}

type VolunteerProfile = {
  userId: string
  name: string
  email: string
  mobile: string
  rollNo: string
  college: string
  nssUnit: string
}

const UI_TEXT = {
  en: {
    loading: "Loading quiz...",
    unavailableTitle: "Quiz Unavailable",
    unavailableFallback: "Quiz not found or not currently active.",
    badgeMinutes: "Minutes",
    badgeQuestions: "Questions",
    fullName: "Full Name *",
    fullNamePlaceholder: "Enter your full name (max 100 chars)",
    email: "Email *",
    emailPlaceholder: "you@example.com",
    mobile: "Mobile Number (10 digits) *",
    mobilePlaceholder: "10-digit mobile number",
    rollNo: "Roll No / Enrollment",
    rollNoPlaceholder: "Optional (max 30 chars)",
    college: "College / School",
    collegePlaceholder: "Institution name",
    prefLang: "Preferred Language",
    startQuiz: "Start Quiz",
    startingQuiz: "Starting Quiz...",
    answered: "Answered",
    tabSwitches: "Tab switches",
    submitQuiz: "Submit Quiz",
    submitting: "Submitting...",
    pt: "pt",
    pts: "pts",
    mobileError: "Please enter a valid 10-digit mobile number.",
  },
  hi: {
    loading: "क्विज़ लोड हो रहा है...",
    unavailableTitle: "क्विज़ उपलब्ध नहीं है",
    unavailableFallback: "क्विज़ नहीं मिला या अभी सक्रिय नहीं है।",
    badgeMinutes: "मिनट",
    badgeQuestions: "प्रश्न",
    fullName: "पूरा नाम *",
    fullNamePlaceholder: "अपना पूरा नाम लिखें (अधिकतम 100 अक्षर)",
    email: "ईमेल *",
    emailPlaceholder: "you@example.com",
    mobile: "मोबाइल नंबर (10 अंक) *",
    mobilePlaceholder: "10 अंकों का मोबाइल नंबर",
    rollNo: "रोल नंबर / नामांकन संख्या",
    rollNoPlaceholder: "वैकल्पिक (अधिकतम 30 अक्षर)",
    college: "कॉलेज / स्कूल",
    collegePlaceholder: "संस्थान का नाम",
    prefLang: "पसंदीदा भाषा",
    startQuiz: "क्विज़ शुरू करें",
    startingQuiz: "शुरू हो रहा है...",
    answered: "उत्तर दिए गए",
    tabSwitches: "टैब स्विच",
    submitQuiz: "क्विज़ सबमिट करें",
    submitting: "सबमिट हो रहा है...",
    pt: "अंक",
    pts: "अंक",
    mobileError: "कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।",
  },
} as const

export default function QuizTakePage() {
  const params = useParams()
  const router = useRouter()
  const slug = String(params?.slug || "")

  const [loading, setLoading] = useState(true)
  const [quiz, setQuiz] = useState<QuizMeta | null>(null)
  const [error, setError] = useState("")

  // Registration form
  const [volunteerProfile, setVolunteerProfile] = useState<VolunteerProfile | null>(null)
  const [showGuestForm, setShowGuestForm] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [mobile, setMobile] = useState("")
  const [rollNo, setRollNo] = useState("")
  const [college, setCollege] = useState("Gautam Buddha University")
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "hi">("en")
  const [registering, setRegistering] = useState(false)
  const [alreadyAttemptId, setAlreadyAttemptId] = useState<string>("")
  const [alreadyMsg, setAlreadyMsg] = useState<string>("")

  // Active attempt
  const [attemptId, setAttemptId] = useState<string>("")
  const [startTime, setStartTime] = useState<string>("")
  const [questions, setQuestions] = useState<ShuffledQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [secondsLeft, setSecondsLeft] = useState<number>(0)
  const [focusLosses, setFocusLosses] = useState<number>(0)
  const [submitting, setSubmitting] = useState(false)
  const submittedRef = useRef(false)

  const t = UI_TEXT[preferredLanguage]
  const enabledFields = quiz?.regFields || [
    "name",
    "rollNo",
    "mobile",
    "email",
    "college",
    "preferredLanguage",
  ]

  useEffect(() => {
    const init = async () => {
      try {
        const savedAttemptId =
          typeof window !== "undefined"
            ? localStorage.getItem(`nss_quiz_attempt_${slug}`) || ""
            : ""

        const url = `/api/quiz/register?slug=${encodeURIComponent(slug)}${
          savedAttemptId ? `&attemptId=${encodeURIComponent(savedAttemptId)}` : ""
        }`
        const res = await fetch(url)
        const json = await res.json()
        if (!res.ok || !json.success) {
          setError(json.message || "Quiz not available")
        } else {
          setQuiz(json.quiz)
          if (json.volunteerProfile) {
            setVolunteerProfile(json.volunteerProfile)
          }
          if (json.attempt && json.questions) {
            setAttemptId(json.attempt.id)
            setStartTime(json.attempt.startTime)
            setPreferredLanguage(json.attempt.preferredLanguage || "en")
            setAnswers(json.attempt.answers || {})
            setFocusLosses(json.attempt.focusLosses || 0)
            setQuestions(json.questions)
          }
        }
      } catch {
        setError("Failed to load quiz.")
      } finally {
        setLoading(false)
      }
    }
    if (slug) init()
  }, [slug])

  const handleSubmit = useCallback(async () => {
    if (!attemptId || submittedRef.current) return
    submittedRef.current = true
    setSubmitting(true)
    try {
      const res = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId,
          focusLosses,
          answers,
        }),
      })
      const json = await res.json()
      if (json.success) {
        localStorage.removeItem(`nss_quiz_attempt_${slug}`)
        router.push(`/quiz/${slug}/result?attemptId=${encodeURIComponent(attemptId)}`)
      } else {
        submittedRef.current = false
        toast.error(json.message || "Submit failed")
        setSubmitting(false)
      }
    } catch {
      submittedRef.current = false
      toast.error("Network error while submitting")
      setSubmitting(false)
    }
  }, [attemptId, focusLosses, answers, router, slug])

  // Countdown Timer
  useEffect(() => {
    if (!attemptId || !startTime || !quiz) return
    const endMs = new Date(startTime).getTime() + quiz.durationMins * 60 * 1000

    const tick = () => {
      const rem = Math.max(0, Math.floor((endMs - Date.now()) / 1000))
      setSecondsLeft(rem)
      if (rem === 0 && !submittedRef.current) {
        toast.info("Time is up! Submitting your quiz...")
        handleSubmit()
      }
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [attemptId, startTime, quiz, handleSubmit])

  // Proctoring: tab switch / blur tracking (deduplicated so 1 switch = 1 count)
  useEffect(() => {
    if (!attemptId) return
    let lastLossAt = 0
    const recordFocusLoss = () => {
      const now = Date.now()
      if (now - lastLossAt < 1000) return
      lastLossAt = now
      setFocusLosses((c) => c + 1)
    }
    const onBlur = () => recordFocusLoss()
    const onVis = () => {
      if (document.hidden) recordFocusLoss()
    }
    window.addEventListener("blur", onBlur)
    document.addEventListener("visibilitychange", onVis)
    return () => {
      window.removeEventListener("blur", onBlur)
      document.removeEventListener("visibilitychange", onVis)
    }
  }, [attemptId])

  const handleStartAsVolunteer = async () => {
    setAlreadyAttemptId("")
    setAlreadyMsg("")
    setRegistering(true)
    try {
      const res = await fetch("/api/quiz/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          useVolunteerSession: true,
          preferredLanguage,
        }),
      })
      const json = await res.json()
      if (json.alreadySubmitted && json.attemptId) {
        setAlreadyAttemptId(json.attemptId)
        setAlreadyMsg(
          json.message || "You have already submitted this quiz (single attempt only)."
        )
        toast.info(json.message || "Attempt already recorded.")
        return
      }
      if (!res.ok || !json.success) {
        toast.error(json.message || "Could not start quiz")
      } else {
        localStorage.setItem(`nss_quiz_attempt_${slug}`, json.attempt.id)
        setAttemptId(json.attempt.id)
        setStartTime(json.attempt.startTime)
        setAnswers(json.attempt.answers || {})
        setQuestions(json.questions || [])
        if (json.resumed) toast.info("Resumed your active quiz session!")
      }
    } catch {
      toast.error("Failed to start quiz")
    } finally {
      setRegistering(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (enabledFields.includes("mobile") && !/^[0-9]{10}$/.test(mobile)) {
      toast.error(t.mobileError)
      return
    }
    setAlreadyAttemptId("")
    setAlreadyMsg("")
    setRegistering(true)
    try {
      const res = await fetch("/api/quiz/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          name: name.trim(),
          email: email.trim(),
          mobile,
          rollNo: rollNo.trim(),
          college: college.trim(),
          preferredLanguage,
        }),
      })
      const json = await res.json()
      if (json.alreadySubmitted && json.attemptId) {
        setAlreadyAttemptId(json.attemptId)
        setAlreadyMsg(
          json.message || "You have already submitted this quiz (single attempt only)."
        )
        toast.info(json.message || "Attempt already recorded.")
        return
      }
      if (!res.ok || !json.success) {
        toast.error(json.message || "Could not start quiz")
      } else {
        localStorage.setItem(`nss_quiz_attempt_${slug}`, json.attempt.id)
        setAttemptId(json.attempt.id)
        setStartTime(json.attempt.startTime)
        setAnswers(json.attempt.answers || {})
        setQuestions(json.questions || [])
        if (json.resumed) toast.info("Resumed your active quiz session!")
      }
    } catch {
      toast.error("Registration error")
    } finally {
      setRegistering(false)
    }
  }

  const handleSelectOption = async (questionId: string, optionKey: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionKey }))
    try {
      await fetch("/api/quiz/save-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId,
          questionId,
          selectedOption: optionKey,
        }),
      })
    } catch {
      // Final submit also sends answers map as fallback
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm" role="status">
        {t.loading}
      </div>
    )
  }

  if (error || !quiz) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-card border rounded-2xl p-8 max-w-md w-full text-center space-y-2">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" aria-hidden="true" />
          <h1 className="font-bold text-lg">{t.unavailableTitle}</h1>
          <p className="text-sm text-muted-foreground">{error || t.unavailableFallback}</p>
        </div>
      </div>
    )
  }

  const mins = Math.floor(secondsLeft / 60)
  const secs = secondsLeft % 60
  const answeredCount = Object.keys(answers).length

  // Registration View
  if (!attemptId) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-background py-10 px-4">
        <div className="max-w-xl mx-auto bg-card border rounded-2xl p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <span className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700">
                NSS Quiz · {quiz.durationMins} {t.badgeMinutes} · {quiz.questionCount || 0}{" "}
                {t.badgeQuestions}
              </span>
              <h1 className="text-2xl font-bold">{quiz.title}</h1>
              {quiz.description && (
                <p className="text-sm text-muted-foreground">{quiz.description}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPreferredLanguage((l) => (l === "en" ? "hi" : "en"))}
              aria-label="Toggle language between English and Hindi"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              {preferredLanguage === "en" ? "EN / हिन्दी" : "हिन्दी / EN"}
            </button>
          </div>

          {alreadyAttemptId && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-2">
              <p className="font-medium">{alreadyMsg}</p>
              <a
                href={`/quiz/${slug}/result?attemptId=${encodeURIComponent(alreadyAttemptId)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
              >
                {preferredLanguage === "hi"
                  ? "मेरा परिणाम और प्रमाणपत्र देखें"
                  : "View My Result & Certificate"}
              </a>
            </div>
          )}

          {volunteerProfile && !showGuestForm ? (
            <div className="p-5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200 font-semibold text-sm">
                  <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />
                  <span>
                    {preferredLanguage === "hi"
                      ? "सत्यापित NSS स्वयंसेवक प्रोफ़ाइल"
                      : "Verified NSS Volunteer Profile"}
                  </span>
                </div>
                {volunteerProfile.nssUnit && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-600 text-white">
                    {volunteerProfile.nssUnit}
                  </span>
                )}
              </div>

              <div className="text-sm space-y-1 text-slate-700 dark:text-slate-300">
                <p className="font-bold text-base text-slate-900 dark:text-white">
                  {volunteerProfile.name}
                </p>
                <p className="text-xs">{volunteerProfile.email}</p>
                <p className="text-xs">
                  {volunteerProfile.college}
                  {volunteerProfile.rollNo && volunteerProfile.rollNo !== "-"
                    ? ` · ID: ${volunteerProfile.rollNo}`
                    : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartAsVolunteer}
                disabled={registering}
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {registering
                  ? t.startingQuiz
                  : preferredLanguage === "hi"
                    ? "1-क्लिक में क्विज़ शुरू करें"
                    : "1-Click Start Quiz as NSS Volunteer"}
              </button>

              <button
                type="button"
                onClick={() => setShowGuestForm(true)}
                className="w-full text-center text-xs text-muted-foreground hover:underline"
              >
                {preferredLanguage === "hi"
                  ? "अतिथि / गैर-NSS प्रतिभागी के रूप में पंजीकरण करें"
                  : "Or register as a Guest / Non-NSS Participant"}
              </button>
            </div>
          ) : (
            <>
              {!volunteerProfile && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-100 dark:bg-muted/40 border text-xs">
                  <span className="text-muted-foreground">
                    {preferredLanguage === "hi"
                      ? "NSS स्वयंसेवक हैं? 1-क्लिक एंट्री के लिए लॉगिन करें।"
                      : "NSS GBU Volunteer? Sign in for 1-click entry (no form needed)."}
                  </span>
                  <Link
                    href={`/login?callbackUrl=${encodeURIComponent(`/quiz/${slug}`)}`}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium hover:opacity-90"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {preferredLanguage === "hi" ? "लॉगिन" : "Login"}
                  </Link>
                </div>
              )}

              <form onSubmit={handleRegister} className="space-y-4 text-sm">
            {enabledFields.includes("name") && (
              <div>
                <label htmlFor="quiz-name" className="text-xs font-medium text-muted-foreground">
                  {t.fullName}
                </label>
                <input
                  id="quiz-name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 mt-1 bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  placeholder={t.fullNamePlaceholder}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {enabledFields.includes("email") && (
                <div>
                  <label htmlFor="quiz-email" className="text-xs font-medium text-muted-foreground">
                    {t.email}
                  </label>
                  <input
                    id="quiz-email"
                    type="email"
                    required
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 mt-1 bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    placeholder={t.emailPlaceholder}
                  />
                </div>
              )}

              {enabledFields.includes("mobile") && (
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="quiz-mobile"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {t.mobile}
                    </label>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {mobile.length}/10
                    </span>
                  </div>
                  <input
                    id="quiz-mobile"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    minLength={10}
                    maxLength={10}
                    required
                    value={mobile}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 10)
                      setMobile(digits)
                    }}
                    className="w-full border rounded-lg px-3 py-2 mt-1 bg-background font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    placeholder={t.mobilePlaceholder}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {enabledFields.includes("rollNo") && (
                <div>
                  <label htmlFor="quiz-roll" className="text-xs font-medium text-muted-foreground">
                    {t.rollNo}
                  </label>
                  <input
                    id="quiz-roll"
                    maxLength={30}
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 mt-1 bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    placeholder={t.rollNoPlaceholder}
                  />
                </div>
              )}

              {enabledFields.includes("college") && (
                <div>
                  <label
                    htmlFor="quiz-college"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {t.college}
                  </label>
                  <input
                    id="quiz-college"
                    maxLength={150}
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 mt-1 bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    placeholder={t.collegePlaceholder}
                  />
                </div>
              )}
            </div>

            {enabledFields.includes("preferredLanguage") && (
              <div>
                <label htmlFor="quiz-lang" className="text-xs font-medium text-muted-foreground">
                  {t.prefLang}
                </label>
                <select
                  id="quiz-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as "en" | "hi")}
                  className="w-full border rounded-lg px-3 py-2 mt-1 bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={registering}
              className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600"
            >
              {registering ? t.startingQuiz : t.startQuiz}
            </button>
              </form>
            </>
          )}
        </div>
      </main>
    )
  }

  // Active Quiz Runner View
  return (
    <main className="min-h-screen bg-slate-50 dark:bg-background pb-16">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur border-b px-4 py-3">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-bold text-sm sm:text-base line-clamp-1">{quiz.title}</h1>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {t.answered} {answeredCount} / {questions.length}
              {focusLosses > 0 && (
                <span className="ml-2 text-amber-600">
                  · {t.tabSwitches}: {focusLosses}
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreferredLanguage((l) => (l === "en" ? "hi" : "en"))}
              aria-label="Switch quiz language"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              {preferredLanguage === "en" ? "EN" : "हिन्दी"}
            </button>

            <div
              role="timer"
              aria-label={`Time remaining: ${mins} minutes ${secs} seconds`}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-sm font-bold ${
                secondsLeft <= 60
                  ? "bg-red-100 text-red-700"
                  : "bg-blue-100 text-blue-800"
              }`}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </div>
          </div>
        </div>
      </header>

      {/* Questions List */}
      <div className="max-w-4xl mx-auto px-4 pt-6 space-y-5">
        {questions.map((q, idx) => {
          const qText =
            preferredLanguage === "hi" && q.questionTextHi
              ? q.questionTextHi
              : q.questionText
          const selected = answers[q.id]

          return (
            <section
              key={q.id}
              aria-labelledby={`q-title-${q.id}`}
              className="bg-card border rounded-xl p-5 space-y-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 id={`q-title-${q.id}`} className="font-medium text-sm sm:text-base">
                  <span className="text-blue-600 font-bold mr-2">Q{idx + 1}.</span>
                  {qText}
                </h2>
                <span className="text-xs text-muted-foreground shrink-0">
                  {q.points} {q.points > 1 ? t.pts : t.pt}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-labelledby={`q-title-${q.id}`}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                {q.options.map((opt) => {
                  const optText =
                    preferredLanguage === "hi" && opt.textHi ? opt.textHi : opt.text
                  const isSelected = selected === opt.key
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleSelectOption(q.id, opt.key)}
                      className={`text-left px-4 py-3 rounded-lg border text-sm transition flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isSelected
                          ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100 font-medium"
                          : "hover:bg-muted/60"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? "border-blue-600 bg-blue-600 text-white" : "border-slate-400"
                        }`}
                      >
                        {isSelected && <CheckCircle2 className="w-3 h-3" />}
                      </span>
                      <span>{optText}</span>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-600"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            {submitting ? t.submitting : t.submitQuiz}
          </button>
        </div>
      </div>
    </main>
  )
}
