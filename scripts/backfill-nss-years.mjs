import fs from "fs"
import path from "path"
import mongoose from "mongoose"

// Load .env.local or .env
for (const envName of [".env.local", ".env"]) {
  const envPath = path.join(process.cwd(), envName)
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
      const m = /^([^#=]+)=(.*)$/.exec(line.trim())
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "")
      }
    }
  }
}

const NSS_SESSION_START_MONTH = 7 // August (0-indexed)

function getAcademicSessionStartYear(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date()
  if (Number.isNaN(d.getTime())) {
    const now = new Date()
    return now.getMonth() >= NSS_SESSION_START_MONTH ? now.getFullYear() : now.getFullYear() - 1
  }
  const year = d.getFullYear()
  return d.getMonth() >= NSS_SESSION_START_MONTH ? year : year - 1
}

function formatAcademicSession(startYear) {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`
}

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI not found in .env.local or .env")
  }

  await mongoose.connect(process.env.MONGODB_URI)
  const col = mongoose.connection.db.collection("nssapplications")

  const now = new Date()
  const currentStart = getAcademicSessionStartYear(now)
  const currentSession = formatAcademicSession(currentStart)

  const approved = await col
    .find({ status: "approved", nssYearOverride: { $ne: true } })
    .project({
      _id: 1,
      enrollment: 1,
      nssEnrollmentYear: 1,
      initialNssYear: 1,
      currentNssYear: 1,
      joinedAcademicYear: 1,
      reviewedAt: 1,
      submittedAt: 1,
      createdAt: 1,
    })
    .toArray()

  const counts = { "first-year": 0, "second-year": 0, completed: 0 }

  const ops = approved.map((app) => {
    const anchorDate = app.reviewedAt || app.submittedAt || app.createdAt || now
    const joinedStart = getAcademicSessionStartYear(anchorDate)
    const joinedAcademicYear = app.joinedAcademicYear || formatAcademicSession(joinedStart)

    const initialNssYear =
      app.initialNssYear ||
      (app.nssEnrollmentYear === "second-year" || app.enrollment === "second-year"
        ? "second-year"
        : "first-year")

    const yearsElapsed = Math.max(0, currentStart - joinedStart)

    let currentNssYear = "first-year"
    if (initialNssYear === "second-year") {
      currentNssYear = yearsElapsed >= 1 ? "completed" : "second-year"
    } else {
      if (yearsElapsed === 0) currentNssYear = "first-year"
      else if (yearsElapsed === 1) currentNssYear = "second-year"
      else currentNssYear = "completed"
    }

    counts[currentNssYear]++

    return {
      updateOne: {
        filter: { _id: app._id },
        update: {
          $set: {
            joinedAcademicYear,
            initialNssYear,
            currentNssYear,
            lastPromotedSession: currentSession,
          },
        },
      },
    }
  })

  if (ops.length > 0) {
    await col.bulkWrite(ops)
  }

  console.log(`Synced ${ops.length} approved volunteers for session ${currentSession}:`)
  console.log(JSON.stringify(counts, null, 2))
  await mongoose.disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
