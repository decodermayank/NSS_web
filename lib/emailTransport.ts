import nodemailer from "nodemailer"
import type Mail from "nodemailer/lib/mailer"
import dbConnect from "@/lib/mongodb"
import EmailSender, { type IEmailSender } from "@/models/EmailSender"
import PortalConfig from "@/models/PortalConfig"
import { decryptSmtpSecret } from "@/lib/smtpCrypto"

export type EmailSendingMode = "failover" | "rotate" | "primary"

export function getTodayDateString(): string {
  // Use IST (UTC+5:30) date string so daily quotas reset at midnight IST
  const now = new Date()
  const istOffsetMs = 5.5 * 60 * 60 * 1000
  return new Date(now.getTime() + istOffsetMs).toISOString().slice(0, 10)
}

function isQuotaOrRateError(err: any): boolean {
  const msg = `${err?.response || ""} ${err?.message || ""} ${err?.code || ""}`.toLowerCase()
  return (
    msg.includes("5.4.5") ||
    msg.includes("550") ||
    msg.includes("421") ||
    msg.includes("454") ||
    msg.includes("daily") ||
    msg.includes("quota") ||
    msg.includes("limit exceeded") ||
    msg.includes("too many") ||
    msg.includes("rate limit")
  )
}

function createNodemailerTransport(config: {
  host: string
  port: number
  secure: boolean
  user: string
  pass: string
}) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure || config.port === 465,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 5000,
    socketTimeout: 15000,
    tls: {
      rejectUnauthorized: false,
    },
  })
}

export async function verifySmtpCredentials(config: {
  host: string
  port: number
  secure: boolean
  email: string
  pass: string
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const transport = createNodemailerTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      user: config.email,
      pass: config.pass,
    })
    await transport.verify()
    return { ok: true }
  } catch (err: any) {
    return { ok: false, error: err?.message || "SMTP verification failed" }
  }
}

async function resetDailyCountersIfNeeded(senders: IEmailSender[], today: string) {
  const staleIds = senders.filter((s) => s.lastResetDate !== today).map((s) => s._id)
  if (staleIds.length > 0) {
    await EmailSender.updateMany(
      { _id: { $in: staleIds } },
      { $set: { sentToday: 0, quotaExhaustedToday: false, lastResetDate: today } },
    )
    for (const s of senders) {
      if (s.lastResetDate !== today) {
        s.sentToday = 0
        s.quotaExhaustedToday = false
        s.lastResetDate = today
      }
    }
  }
}

export function orderSendersForDispatch<
  T extends {
    isActive: boolean
    isPrimary: boolean
    sentToday: number
    dailyLimit: number
    quotaExhaustedToday?: boolean
  },
>(senders: T[], mode: EmailSendingMode): T[] {
  const active = senders.filter((s) => s.isActive)
  if (active.length === 0) return []

  const primary = active.find((s) => s.isPrimary) || active[0]
  if (mode === "primary") {
    return [primary]
  }

  const available = active.filter((s) => !s.quotaExhaustedToday && s.sentToday < s.dailyLimit)

  if (mode === "rotate") {
    const sortedAvailable = [...available].sort((a, b) => a.sentToday - b.sentToday)
    return sortedAvailable.length > 0 ? sortedAvailable : [primary]
  }

  // "failover" (default): Primary first while under limit, then remaining available senders
  if (available.length === 0) {
    return [primary]
  }

  const primaryIsAvailable = available.includes(primary)
  const backups = available.filter((s) => s !== primary).sort((a, b) => a.sentToday - b.sentToday)
  return primaryIsAvailable ? [primary, ...backups] : backups
}

export async function sendMailWithActiveTransport(mailOptions: Mail.Options) {
  await dbConnect()

  const today = getTodayDateString()
  const [config, activeSenders] = await Promise.all([
    PortalConfig.findOne({ key: "default" }).select("emailSendingMode").lean() as Promise<{
      emailSendingMode?: EmailSendingMode
    } | null>,
    EmailSender.find({ isActive: true }).sort({ isPrimary: -1, sentToday: 1, createdAt: 1 }),
  ])

  const mode: EmailSendingMode = config?.emailSendingMode || "failover"

  if (activeSenders.length > 0) {
    await resetDailyCountersIfNeeded(activeSenders, today)
    const orderedSenders = orderSendersForDispatch(activeSenders, mode)

    let lastError: any = null
    for (const sender of orderedSenders) {
      try {
        const pass = decryptSmtpSecret(sender.encryptedPass)
        const transport = createNodemailerTransport({
          host: sender.host,
          port: sender.port,
          secure: sender.secure,
          user: sender.email,
          pass,
        })

        const result = await transport.sendMail({
          ...mailOptions,
          from: sender.email,
        })

        await EmailSender.updateOne(
          { _id: sender._id },
          {
            $inc: { sentToday: 1 },
            $set: { lastResetDate: today, lastError: "" },
          },
        )

        return result
      } catch (err: any) {
        lastError = err
        const quotaHit = isQuotaOrRateError(err)
        await EmailSender.updateOne(
          { _id: sender._id },
          {
            $set: {
              lastError: err?.message || "Send failed",
              ...(quotaHit ? { quotaExhaustedToday: true } : {}),
            },
          },
        )
        if (mode === "primary") {
          throw err
        }
      }
    }

    if (lastError) {
      throw lastError
    }
  }

  // Fallback to .env SMTP configuration when no active DB sender is configured
  const envUser = process.env.SMTP_USER
  const envPass = process.env.SMTP_PASS
  if (!envUser || !envPass) {
    throw new Error("No active SMTP sender configured in Admin Dashboard or .env")
  }

  const envPort = Number.parseInt(process.env.SMTP_PORT || "587", 10)
  const envTransport = createNodemailerTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: envPort,
    secure: process.env.SMTP_SECURE === "true" || envPort === 465,
    user: envUser,
    pass: envPass,
  })

  return await envTransport.sendMail({
    ...mailOptions,
    from: envUser,
  })
}
