import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import mongoose from "mongoose"
import { BSON } from "mongodb"
import zlib from "zlib"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

async function ensureSuperAdmin() {
  const session = (await getServerSession(authOptions)) as any
  if (!session?.user?.id) {
    return {
      error: NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 }),
      session: null,
    }
  }

  if (session.user.role !== "admin") {
    return {
      error: NextResponse.json(
        { success: false, message: "Forbidden: Super admin access required" },
        { status: 403 },
      ),
      session: null,
    }
  }

  return { error: null, session }
}

function formatTimestampForFilename(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
}

export async function GET(request: NextRequest) {
  const { error, session } = await ensureSuperAdmin()
  if (error) return error

  try {
    await dbConnect()
    const db = mongoose.connection.db
    if (!db) {
      return NextResponse.json(
        { success: false, message: "Database connection is not ready" },
        { status: 500 },
      )
    }

    const allCollections = await db.listCollections().toArray()
    const collectionNames = allCollections
      .map((c) => c.name)
      .filter((name) => !name.startsWith("system."))
      .sort((a, b) => a.localeCompare(b))

    const { searchParams } = new URL(request.url)
    const isDownload = searchParams.get("download") === "1"

    if (!isDownload) {
      const stats = await Promise.all(
        collectionNames.map(async (name) => {
          const count = await db.collection(name).countDocuments()
          return { name, count }
        }),
      )
      const totalDocuments = stats.reduce((sum, item) => sum + item.count, 0)

      return NextResponse.json({
        success: true,
        database: db.databaseName,
        collections: stats,
        totalCollections: stats.length,
        totalDocuments,
        checkedAt: new Date().toISOString(),
      })
    }

    // Download mode
    const format = searchParams.get("format") === "json" ? "json" : "gz"
    const requestedParam = searchParams.get("collections")?.trim()
    let targetCollections = collectionNames

    if (requestedParam) {
      const requestedSet = new Set(
        requestedParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      )
      targetCollections = collectionNames.filter((name) => requestedSet.has(name))
      if (targetCollections.length === 0) {
        return NextResponse.json(
          { success: false, message: "No matching collections selected for backup" },
          { status: 400 },
        )
      }
    }

    const exportedData: Record<string, unknown[]> = {}
    let totalDocuments = 0

    for (const name of targetCollections) {
      const docs = await db.collection(name).find({}).toArray()
      exportedData[name] = docs
      totalDocuments += docs.length
    }

    const now = new Date()
    const payload = {
      metadata: {
        format: "mongodb-ejson-v1",
        database: db.databaseName,
        exportedAt: now.toISOString(),
        exportedBy: session.user.email || session.user.id,
        collectionsCount: targetCollections.length,
        totalDocuments,
        collections: targetCollections,
      },
      collections: exportedData,
    }

    const ejsonString =
      format === "json"
        ? BSON.EJSON.stringify(payload, undefined, 2)
        : BSON.EJSON.stringify(payload)

    const stamp = formatTimestampForFilename(now)
    const scopeSuffix =
      targetCollections.length === collectionNames.length ? "full" : `${targetCollections.length}-collections`
    const baseFilename = `nss-db-backup-${scopeSuffix}-${stamp}`

    if (format === "gz") {
      const compressed = zlib.gzipSync(Buffer.from(ejsonString, "utf-8"))
      return new NextResponse(compressed, {
        status: 200,
        headers: {
          "Content-Type": "application/gzip",
          "Content-Disposition": `attachment; filename="${baseFilename}.json.gz"`,
          "Content-Length": String(compressed.length),
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      })
    }

    const buffer = Buffer.from(ejsonString, "utf-8")
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseFilename}.json"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    })
  } catch (err) {
    console.error("Database backup error:", err)
    return NextResponse.json(
      { success: false, message: "Failed to generate database backup" },
      { status: 500 },
    )
  }
}
