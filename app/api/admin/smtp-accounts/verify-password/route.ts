import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import bcrypt from "bcryptjs"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import User from "@/models/User"
import AuditLog from "@/models/AuditLog"
import { signUnlockToken } from "@/lib/smtpCrypto"

export const dynamic = "force-dynamic"

export const SMTP_UNLOCK_COOKIE = "nss_smtp_unlock"
const UNLOCK_TTL_MS = 10 * 60 * 1000 // 10 minutes

export async function POST(request: NextRequest) {
  try {
    const session = (await getServerSession(authOptions)) as any
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
    }

    await dbConnect()
    const user = await User.findById(session.user.id).select("role permissions password email name")
    if (!user) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 })
    }

    const canManageSmtp =
      user.role === "admin" ||
      (user.role === "sub-admin" && Array.isArray(user.permissions) && user.permissions.includes("email.smtp"))

    if (!canManageSmtp) {
      return NextResponse.json(
        { success: false, message: "Only Super Admin or permitted admins can manage SMTP settings" },
        { status: 403 },
      )
    }

    const body = await request.json().catch(() => ({}))
    if (body?.action === "lock") {
      const response = NextResponse.json({ success: true, unlocked: false, message: "SMTP settings locked" })
      response.cookies.set(SMTP_UNLOCK_COOKIE, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
      })
      return response
    }

    const password = typeof body?.password === "string" ? body.password : ""
    if (!password) {
      return NextResponse.json({ success: false, message: "Admin password is required" }, { status: 400 })
    }

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      return NextResponse.json({ success: false, message: "Incorrect password" }, { status: 401 })
    }

    const expiresAt = Date.now() + UNLOCK_TTL_MS
    const token = signUnlockToken(String(user._id), expiresAt)

    await AuditLog.create({
      actorId: user._id,
      actorRole: user.role,
      action: "smtp_unlock",
      targetType: "EmailSender",
      targetId: "smtp-settings",
      details: `${user.email} unlocked SMTP settings for 10 minutes`,
    })

    const response = NextResponse.json({
      success: true,
      unlocked: true,
      expiresAt,
      message: "Security verification passed. SMTP settings unlocked for 10 minutes.",
    })

    response.cookies.set(SMTP_UNLOCK_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(UNLOCK_TTL_MS / 1000),
    })

    return response
  } catch (error: any) {
    console.error("SMTP unlock error:", error)
    return NextResponse.json({ success: false, message: error?.message || "Internal server error" }, { status: 500 })
  }
}
