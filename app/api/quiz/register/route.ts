import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import Quiz from "@/models/Quiz"
import QuizAttempt from "@/models/QuizAttempt"
import User from "@/models/User"
import NSSApplication from "@/models/NSSApplication"
import { seededShuffle } from "@/lib/seededShuffle"

export const dynamic = "force-dynamic"

function sanitizeQuestionsForAttempt(quiz: any, attemptId: string) {
  const rawQuestions = (quiz.questions || []).map((q: any) => {
    const qId = String(q._id)
    const options = [
      { key: "a", text: q.optionA, textHi: q.optionAHi || "" },
      { key: "b", text: q.optionB, textHi: q.optionBHi || "" },
      { key: "c", text: q.optionC, textHi: q.optionCHi || "" },
      { key: "d", text: q.optionD, textHi: q.optionDHi || "" },
    ]
    const shouldShuffleOptions =
      quiz.shuffleOptions !== undefined ? quiz.shuffleOptions : quiz.shuffleQuestions
    const shuffledOptions = shouldShuffleOptions
      ? seededShuffle(options, `${attemptId}:${qId}`)
      : options

    return {
      id: qId,
      questionText: q.questionText,
      questionTextHi: q.questionTextHi || "",
      points: q.points || 1,
      options: shuffledOptions,
    }
  })

  return quiz.shuffleQuestions
    ? seededShuffle(rawQuestions, attemptId)
    : rawQuestions
}

async function resolveLoggedInVolunteerProfile() {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) return null

    const [user, app] = await Promise.all([
      User.findById(session.user.id)
        .select("name email phone role assignedUnits")
        .lean() as Promise<any>,
      NSSApplication.findOne({ userId: session.user.id })
        .select("nameEnglish emailId mobileNo unitNo institutionalIdCard institutionName formNo")
        .lean() as Promise<any>,
    ])

    if (!user) return null
    const rawDigits = String(app?.mobileNo || user.phone || "").replace(/\D/g, "")
    const mobile = rawDigits.length >= 10 ? rawDigits.slice(-10) : ""
    const unitRaw = app?.unitNo || user.assignedUnits?.[0] || ""
    const nssUnit = unitRaw ? (String(unitRaw).toLowerCase().includes("unit") ? String(unitRaw) : `Unit ${unitRaw}`) : ""

    return {
      userId: String(user._id),
      name: app?.nameEnglish || user.name || "",
      email: (app?.emailId || user.email || "").toLowerCase(),
      mobile,
      rollNo: app?.institutionalIdCard || app?.formNo || "-",
      college: app?.institutionName || "Gautam Buddha University",
      nssUnit,
    }
  } catch {
    return null
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const slug = (searchParams.get("slug") || "").trim().toLowerCase()
    const attemptId = (searchParams.get("attemptId") || "").trim()

    if (!slug) {
      return NextResponse.json({ success: false, message: "slug is required" }, { status: 400 })
    }

    await dbConnect()
    const quiz = (await Quiz.findOne({ slug }).lean()) as any
    if (!quiz || quiz.status === "draft") {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 })
    }

    const volunteerProfile = await resolveLoggedInVolunteerProfile()

    if (attemptId) {
      const attempt = (await QuizAttempt.findOne({
        _id: attemptId,
        quizId: quiz._id,
      }).lean()) as any

      if (attempt && attempt.status === "started") {
        const questions = sanitizeQuestionsForAttempt(quiz, String(attempt._id))
        const answersObj =
          attempt.answers instanceof Map
            ? Object.fromEntries(attempt.answers)
            : attempt.answers || {}

        return NextResponse.json({
          success: true,
          volunteerProfile,
          quiz: {
            id: String(quiz._id),
            title: quiz.title,
            slug: quiz.slug,
            description: quiz.description,
            durationMins: quiz.durationMins,
            startTime: quiz.startTime,
            endTime: quiz.endTime,
            status: quiz.status,
            regFields: quiz.regFields,
          },
          attempt: {
            id: String(attempt._id),
            name: attempt.name,
            preferredLanguage: attempt.preferredLanguage,
            startTime: attempt.startTime,
            answers: answersObj,
            focusLosses: attempt.focusLosses || 0,
          },
          questions,
        })
      }
    }

    return NextResponse.json({
      success: true,
      volunteerProfile,
      quiz: {
        id: String(quiz._id),
        title: quiz.title,
        slug: quiz.slug,
        description: quiz.description,
        durationMins: quiz.durationMins,
        startTime: quiz.startTime,
        endTime: quiz.endTime,
        status: quiz.status,
        regFields: quiz.regFields || ["name", "rollNo", "mobile", "email", "college", "preferredLanguage"],
        questionCount: quiz.questions?.length || 0,
      },
    })
  } catch (err: any) {
    console.error("Quiz GET error:", err)
    return NextResponse.json({ success: false, message: "Failed to load quiz" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const slug = String(body?.slug || "").trim().toLowerCase()
    const preferredLanguage = body?.preferredLanguage === "hi" ? "hi" : "en"
    const useVolunteerSession = Boolean(body?.useVolunteerSession)

    if (!slug) {
      return NextResponse.json({ success: false, message: "Quiz slug is required." }, { status: 400 })
    }

    await dbConnect()
    const quiz = (await Quiz.findOne({ slug }).lean()) as any
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found." }, { status: 404 })
    }

    const now = Date.now()
    const startMs = new Date(quiz.startTime).getTime()
    const endMs = new Date(quiz.endTime).getTime()

    if (quiz.status !== "active" || now < startMs || now > endMs) {
      return NextResponse.json(
        { success: false, message: "This quiz is not currently accepting responses." },
        { status: 403 }
      )
    }

    const enabledFields: string[] = Array.isArray(quiz.regFields)
      ? quiz.regFields
      : ["name", "rollNo", "mobile", "email", "college", "preferredLanguage"]

    // Layer 1: Logged-in NSS Volunteer 1-click entry
    const sessionProfile = await resolveLoggedInVolunteerProfile()
    let participantType: "nss_volunteer" | "external" = "external"
    let userId: string | undefined
    let nssUnit = ""

    let rawName = String(body?.name || "").trim().slice(0, 100)
    let rawEmail = String(body?.email || "").trim().toLowerCase().slice(0, 120)
    let rawMobileDigits = String(body?.mobile || "").replace(/\D/g, "")
    let rawRollNo = String(body?.rollNo || "").trim().slice(0, 30)
    let rawCollege = String(body?.college || "").trim().slice(0, 150)

    if (sessionProfile && useVolunteerSession) {
      participantType = "nss_volunteer"
      userId = sessionProfile.userId
      nssUnit = sessionProfile.nssUnit
      rawName = sessionProfile.name || rawName
      rawEmail = sessionProfile.email || rawEmail
      if (sessionProfile.mobile) rawMobileDigits = sessionProfile.mobile
      rawRollNo = sessionProfile.rollNo || rawRollNo
      rawCollege = sessionProfile.college || rawCollege
    }

    const name = rawName || "Participant"
    if (!(sessionProfile && useVolunteerSession) && enabledFields.includes("name") && rawName.length < 2) {
      return NextResponse.json(
        { success: false, message: "Full name (min 2 characters) is required." },
        { status: 400 }
      )
    }

    if (!(sessionProfile && useVolunteerSession) && enabledFields.includes("email")) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        return NextResponse.json(
          { success: false, message: "Please enter a valid email address." },
          { status: 400 }
        )
      }
    }

    if (!(sessionProfile && useVolunteerSession) && enabledFields.includes("mobile")) {
      if (!/^[0-9]{10}$/.test(rawMobileDigits)) {
        return NextResponse.json(
          { success: false, message: "Mobile number must be exactly 10 digits." },
          { status: 400 }
        )
      }
    }

    const email =
      rawEmail || `no_email_${Date.now()}_${Math.floor(Math.random() * 10000)}@nss.local`
    const mobile =
      rawMobileDigits.length === 10
        ? rawMobileDigits
        : `M_${Date.now()}_${Math.floor(Math.random() * 10000)}`
    const rollNo = rawRollNo || "-"
    const college = rawCollege || "-"

    // Layer 2: Safety-net lookup if guest form used a registered NSS volunteer email/mobile
    if (participantType === "external") {
      const orLookup: any[] = []
      if (rawEmail) orLookup.push({ emailId: rawEmail })
      if (rawMobileDigits.length === 10) orLookup.push({ mobileNo: rawMobileDigits })
      if (orLookup.length > 0) {
        const matchedApp = (await NSSApplication.findOne({ $or: orLookup })
          .select("userId unitNo")
          .lean()) as any
        if (matchedApp) {
          participantType = "nss_volunteer"
          if (matchedApp.userId) userId = String(matchedApp.userId)
          if (matchedApp.unitNo) {
            nssUnit = String(matchedApp.unitNo).toLowerCase().includes("unit")
              ? String(matchedApp.unitNo)
              : `Unit ${matchedApp.unitNo}`
          }
        } else if (rawEmail) {
          const matchedUser = (await User.findOne({ email: rawEmail, role: "volunteer" })
            .select("_id assignedUnits")
            .lean()) as any
          if (matchedUser) {
            participantType = "nss_volunteer"
            userId = String(matchedUser._id)
            if (matchedUser.assignedUnits?.[0]) {
              nssUnit = `Unit ${matchedUser.assignedUnits[0]}`
            }
          }
        }
      }
    }

    // Check existing attempt by email or mobile based on admin quiz limitation settings
    const checkEmail = quiz.preventDuplicateEmail !== false && Boolean(rawEmail)
    const checkMobile = quiz.preventDuplicateMobile !== false && rawMobileDigits.length === 10
    const duplicateOr: any[] = []
    if (checkEmail) duplicateOr.push({ email })
    if (checkMobile) duplicateOr.push({ mobile })

    const existing = duplicateOr.length
      ? ((await QuizAttempt.findOne({
          quizId: quiz._id,
          $or: duplicateOr,
        }).lean()) as any)
      : null

    if (existing) {
      if (existing.status === "submitted") {
        return NextResponse.json(
          {
            success: false,
            alreadySubmitted: true,
            attemptId: String(existing._id),
            message: "You have already submitted this quiz (single attempt only).",
          },
          { status: 409 }
        )
      }

      const questions = sanitizeQuestionsForAttempt(quiz, String(existing._id))
      const answersObj =
        existing.answers instanceof Map
          ? Object.fromEntries(existing.answers)
          : existing.answers || {}

      return NextResponse.json({
        success: true,
        resumed: true,
        attempt: {
          id: String(existing._id),
          name: existing.name,
          preferredLanguage: existing.preferredLanguage,
          startTime: existing.startTime,
          answers: answersObj,
          focusLosses: existing.focusLosses || 0,
        },
        questions,
      })
    }

    const attempt = await QuizAttempt.create({
      quizId: quiz._id,
      userId: userId || undefined,
      participantType,
      nssUnit,
      name,
      rollNo,
      mobile,
      email,
      college,
      preferredLanguage,
      startTime: new Date(),
      status: "started",
    })

    const questions = sanitizeQuestionsForAttempt(quiz, String(attempt._id))

    return NextResponse.json(
      {
        success: true,
        resumed: false,
        attempt: {
          id: String(attempt._id),
          name: attempt.name,
          preferredLanguage: attempt.preferredLanguage,
          startTime: attempt.startTime,
          answers: {},
          focusLosses: 0,
        },
        questions,
      },
      { status: 201 }
    )
  } catch (err: any) {
    console.error("Quiz register error:", err)
    return NextResponse.json(
      { success: false, message: err?.message || "Registration failed" },
      { status: 500 }
    )
  }
}
