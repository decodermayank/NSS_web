import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import dbConnect from "@/lib/mongodb"
import User from "@/models/User"
import EmailSender from "@/models/EmailSender"
import PortalConfig from "@/models/PortalConfig"
import AuditLog from "@/models/AuditLog"
import { decryptSmtpSecret, encryptSmtpSecret, maskEmailAddress, verifyUnlockToken } from "@/lib/smtpCrypto"
import { verifySmtpCredentials } from "@/lib/emailTransport"
import { SMTP_UNLOCK_COOKIE } from "./verify-password/route"

export const dynamic = "force-dynamic"

function getTodayDateString(): string {
  const istOffsetMs = 5.5 * 60 * 60 * 1000
  return new Date(Date.now() + istOffsetMs).toISOString().slice(0, 10)
}

async function getAuthorizedActor(request: NextRequest, requireManage: boolean, requireUnlock: boolean) {
  const session = (await getServerSession(authOptions)) as any
  if (!session?.user?.id) {
    return { error: NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 }) }
  }

  await dbConnect()
  const user = await User.findById(session.user.id).select("role permissions email name")
  if (!user || (user.role !== "admin" && user.role !== "sub-admin")) {
    return { error: NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 }) }
  }

  const perms: string[] = Array.isArray(user.permissions) ? user.permissions : []
  const isSuperAdmin = user.role === "admin"
  const canManageSmtp = isSuperAdmin || perms.includes("email.smtp")

  if (requireManage && !canManageSmtp) {
    return {
      error: NextResponse.json(
        { success: false, message: "Only Super Admin or permitted admins can modify SMTP settings" },
        { status: 403 },
      ),
    }
  }

  const unlockCookie = request.cookies.get(SMTP_UNLOCK_COOKIE)?.value
  const isUnlocked = canManageSmtp && verifyUnlockToken(unlockCookie, String(user._id))

  if (requireUnlock && !isUnlocked) {
    return {
      error: NextResponse.json(
        {
          success: false,
          code: "UNLOCK_REQUIRED",
          message: "Please verify your admin password to unlock SMTP changes.",
        },
        { status: 403 },
      ),
    }
  }

  return { user, isSuperAdmin, canManageSmtp, isUnlocked }
}

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthorizedActor(request, false, false)
    if (auth.error) return auth.error

    const today = getTodayDateString()
    await EmailSender.updateMany(
      { lastResetDate: { $ne: today } },
      { $set: { sentToday: 0, quotaExhaustedToday: false, lastResetDate: today } },
    )

    const [accounts, config, subAdmins] = await Promise.all([
      EmailSender.find()
        .select("-encryptedPass")
        .sort({ isPrimary: -1, createdAt: 1 })
        .lean(),
      PortalConfig.findOne({ key: "default" }).select("emailSendingMode").lean() as Promise<{
        emailSendingMode?: "failover" | "rotate" | "primary"
      } | null>,
      auth.isSuperAdmin
        ? User.find({ role: "sub-admin", status: "accepted" })
            .select("name email permissions designation")
            .sort({ name: 1 })
            .lean()
        : Promise.resolve([]),
    ])

    const envUser = process.env.SMTP_USER || ""
    const envPass = process.env.SMTP_PASS || ""

    return NextResponse.json({
      success: true,
      accounts,
      emailSendingMode: config?.emailSendingMode || "failover",
      canManageSmtp: auth.canManageSmtp,
      isSuperAdmin: auth.isSuperAdmin,
      isUnlocked: auth.isUnlocked,
      envFallback: {
        configured: Boolean(envUser && envPass),
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: Number.parseInt(process.env.SMTP_PORT || "587", 10),
        maskedEmail: envUser ? maskEmailAddress(envUser) : "",
      },
      subAdmins: auth.isSuperAdmin
        ? (subAdmins as any[]).map((u) => ({
            _id: String(u._id),
            name: u.name,
            email: u.email,
            designation: u.designation || "",
            hasSmtpPermission: Array.isArray(u.permissions) && u.permissions.includes("email.smtp"),
          }))
        : undefined,
    })
  } catch (error: any) {
    console.error("GET /api/admin/smtp-accounts error:", error)
    return NextResponse.json({ success: false, message: error?.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthorizedActor(request, true, true)
    if (auth.error) return auth.error

    const body = await request.json()
    const label = String(body.label || "").trim()
    const provider = ["gmail", "workspace", "custom"].includes(body.provider) ? body.provider : "gmail"
    const host = String(body.host || "smtp.gmail.com").trim()
    const port = Number.parseInt(String(body.port || "587"), 10)
    const secure = Boolean(body.secure) || port === 465
    const email = String(body.email || "").trim().toLowerCase()
    const password = String(body.password || "").trim()
    const dailyLimit = Math.max(1, Math.min(100000, Number.parseInt(String(body.dailyLimit || "500"), 10) || 500))
    const isPrimary = Boolean(body.isPrimary)

    if (!label || !email || !password || !host || !Number.isFinite(port)) {
      return NextResponse.json(
        { success: false, message: "Label, SMTP host, port, email, and app password are required" },
        { status: 400 },
      )
    }

    const existing = await EmailSender.findOne({ email }).select("_id").lean()
    if (existing) {
      return NextResponse.json({ success: false, message: "This sender email is already configured" }, { status: 409 })
    }

    // Verify SMTP connection before saving
    const verification = await verifySmtpCredentials({ host, port, secure, email, pass: password })
    if (!verification.ok) {
      return NextResponse.json(
        {
          success: false,
          message: `SMTP verification failed: ${verification.error || "Check email and 16-char Google App Password"}`,
        },
        { status: 400 },
      )
    }

    const totalCount = await EmailSender.countDocuments()
    const shouldBePrimary = isPrimary || totalCount === 0

    if (shouldBePrimary) {
      await EmailSender.updateMany({}, { $set: { isPrimary: false } })
    }

    const created = await EmailSender.create({
      label,
      provider,
      host,
      port,
      secure,
      email,
      encryptedPass: encryptSmtpSecret(password),
      dailyLimit,
      sentToday: 0,
      lastResetDate: getTodayDateString(),
      isActive: true,
      isPrimary: shouldBePrimary,
      lastVerifiedAt: new Date(),
      lastError: "",
      addedBy: auth.user._id,
      updatedBy: auth.user._id,
    })

    await AuditLog.create({
      actorId: auth.user._id,
      actorRole: auth.user.role,
      action: "smtp_account_added",
      targetType: "EmailSender",
      targetId: String(created._id),
      details: `Added SMTP sender ${email} (${label})`,
    })

    const safeCreated = created.toObject()
    delete (safeCreated as any).encryptedPass

    return NextResponse.json({ success: true, account: safeCreated, message: "Sender account verified and added" })
  } catch (error: any) {
    console.error("POST /api/admin/smtp-accounts error:", error)
    return NextResponse.json({ success: false, message: error?.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthorizedActor(request, true, true)
    if (auth.error) return auth.error

    const body = await request.json()

    // 1. Super Admin delegating/revoking email.smtp permission for a sub-admin
    if (body.action === "toggleSubAdminPermission") {
      if (!auth.isSuperAdmin) {
        return NextResponse.json(
          { success: false, message: "Only the Super Admin can grant or revoke SMTP management permission" },
          { status: 403 },
        )
      }

      const targetUserId = String(body.userId || "")
      const allow = Boolean(body.allow)
      const targetUser = await User.findById(targetUserId).select("role permissions email name")
      if (!targetUser || targetUser.role !== "sub-admin") {
        return NextResponse.json({ success: false, message: "Sub-admin user not found" }, { status: 404 })
      }

      const currentPerms = new Set<string>(Array.isArray(targetUser.permissions) ? targetUser.permissions : [])
      if (allow) {
        currentPerms.add("email.smtp")
      } else {
        currentPerms.delete("email.smtp")
      }
      targetUser.permissions = Array.from(currentPerms)
      await targetUser.save()

      await AuditLog.create({
        actorId: auth.user._id,
        actorRole: auth.user.role,
        action: allow ? "smtp_permission_granted" : "smtp_permission_revoked",
        targetType: "User",
        targetId: String(targetUser._id),
        details: `${allow ? "Granted" : "Revoked"} email.smtp permission for ${targetUser.email}`,
      })

      return NextResponse.json({
        success: true,
        message: `${allow ? "Granted" : "Revoked"} SMTP management permission for ${targetUser.name}`,
      })
    }

    // 2. Update sending mode (failover, rotate, or primary)
    if (body.action === "setSendingMode") {
      const mode = ["failover", "rotate", "primary"].includes(body.emailSendingMode)
        ? body.emailSendingMode
        : "failover"
      await PortalConfig.findOneAndUpdate(
        { key: "default" },
        { $set: { emailSendingMode: mode, updatedBy: auth.user._id } },
        { upsert: true, new: true },
      )

      await AuditLog.create({
        actorId: auth.user._id,
        actorRole: auth.user.role,
        action: "smtp_mode_updated",
        targetType: "PortalConfig",
        targetId: "default",
        details: `Set email sending mode to ${mode}`,
      })

      return NextResponse.json({ success: true, emailSendingMode: mode, message: `Sending mode set to ${mode}` })
    }

    // 2b. Reset today's quota flag / counter for a sender
    if (body.action === "resetQuota") {
      const targetId = String(body.id || "")
      if (!targetId) {
        return NextResponse.json({ success: false, message: "Sender id is required" }, { status: 400 })
      }
      const updated = await EmailSender.findByIdAndUpdate(
        targetId,
        {
          $set: {
            quotaExhaustedToday: false,
            lastError: "",
            ...(body.resetCounter ? { sentToday: 0 } : {}),
            updatedBy: auth.user._id,
          },
        },
        { new: true },
      ).select("-encryptedPass")
      if (!updated) {
        return NextResponse.json({ success: false, message: "Sender account not found" }, { status: 404 })
      }
      return NextResponse.json({
        success: true,
        account: updated,
        message: `Cleared quota block for ${updated.email}`,
      })
    }

    // 3. Update an existing EmailSender account
    const id = String(body.id || "")
    if (!id) {
      return NextResponse.json({ success: false, message: "Sender account id is required" }, { status: 400 })
    }

    const sender = await EmailSender.findById(id)
    if (!sender) {
      return NextResponse.json({ success: false, message: "Sender account not found" }, { status: 404 })
    }

    const nextHost = body.host !== undefined ? String(body.host).trim() : sender.host
    const nextPort = body.port !== undefined ? Number.parseInt(String(body.port), 10) : sender.port
    const nextSecure = body.secure !== undefined ? Boolean(body.secure) || nextPort === 465 : sender.secure
    const nextEmail = body.email !== undefined ? String(body.email).trim().toLowerCase() : sender.email
    const newPassword = typeof body.password === "string" && body.password.trim() ? body.password.trim() : ""

    const connectionChanged =
      Boolean(newPassword) ||
      nextHost !== sender.host ||
      nextPort !== sender.port ||
      nextSecure !== sender.secure ||
      nextEmail !== sender.email

    if (connectionChanged) {
      const passToTest = newPassword || decryptSmtpSecret(sender.encryptedPass)
      const verification = await verifySmtpCredentials({
        host: nextHost,
        port: nextPort,
        secure: nextSecure,
        email: nextEmail,
        pass: passToTest,
      })
      if (!verification.ok) {
        return NextResponse.json(
          { success: false, message: `SMTP verification failed: ${verification.error}` },
          { status: 400 },
        )
      }
      sender.lastVerifiedAt = new Date()
      sender.lastError = ""
    }

    if (body.label !== undefined) sender.label = String(body.label).trim()
    if (body.provider !== undefined && ["gmail", "workspace", "custom"].includes(body.provider)) {
      sender.provider = body.provider
    }
    sender.host = nextHost
    sender.port = nextPort
    sender.secure = nextSecure
    sender.email = nextEmail
    if (newPassword) {
      sender.encryptedPass = encryptSmtpSecret(newPassword)
    }
    if (body.dailyLimit !== undefined) {
      sender.dailyLimit = Math.max(1, Math.min(100000, Number.parseInt(String(body.dailyLimit), 10) || 500))
    }
    if (body.isActive !== undefined) {
      sender.isActive = Boolean(body.isActive)
    }
    if (body.isPrimary === true) {
      await EmailSender.updateMany({ _id: { $ne: sender._id } }, { $set: { isPrimary: false } })
      sender.isPrimary = true
      sender.isActive = true
    }
    sender.updatedBy = auth.user._id
    await sender.save()

    await AuditLog.create({
      actorId: auth.user._id,
      actorRole: auth.user.role,
      action: "smtp_account_updated",
      targetType: "EmailSender",
      targetId: String(sender._id),
      details: `Updated SMTP sender ${sender.email}`,
    })

    const safeUpdated = sender.toObject()
    delete (safeUpdated as any).encryptedPass

    return NextResponse.json({ success: true, account: safeUpdated, message: "Sender account updated" })
  } catch (error: any) {
    console.error("PATCH /api/admin/smtp-accounts error:", error)
    return NextResponse.json({ success: false, message: error?.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthorizedActor(request, true, true)
    if (auth.error) return auth.error

    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (!id) {
      return NextResponse.json({ success: false, message: "Sender account id is required" }, { status: 400 })
    }

    const deleted = await EmailSender.findByIdAndDelete(id).select("email label isPrimary")
    if (!deleted) {
      return NextResponse.json({ success: false, message: "Sender account not found" }, { status: 404 })
    }

    // If deleted account was primary, promote another active account if one exists
    if (deleted.isPrimary) {
      const nextAccount = await EmailSender.findOne({ isActive: true }).sort({ createdAt: 1 })
      if (nextAccount) {
        nextAccount.isPrimary = true
        await nextAccount.save()
      }
    }

    await AuditLog.create({
      actorId: auth.user._id,
      actorRole: auth.user.role,
      action: "smtp_account_deleted",
      targetType: "EmailSender",
      targetId: String(id),
      details: `Deleted SMTP sender ${deleted.email} (${deleted.label})`,
    })

    return NextResponse.json({ success: true, message: "Sender account removed" })
  } catch (error: any) {
    console.error("DELETE /api/admin/smtp-accounts error:", error)
    return NextResponse.json({ success: false, message: error?.message || "Internal server error" }, { status: 500 })
  }
}
