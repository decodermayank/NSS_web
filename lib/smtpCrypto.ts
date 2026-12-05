import crypto from "crypto"

const ALGORITHM = "aes-256-gcm"

function getEncryptionKey(): Buffer {
  const secret =
    process.env.SMTP_ENCRYPTION_KEY ||
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET ||
    "nss-default-fallback-secret-change-in-env"
  return crypto.createHash("sha256").update(secret).digest()
}

export function encryptSmtpSecret(plainText: string): string {
  const key = getEncryptionKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()])
  const authTag = cipher.getAuthTag()
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`
}

export function decryptSmtpSecret(payload: string): string {
  const parts = payload.split(":")
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted SMTP credential format")
  }
  const [ivHex, tagHex, dataHex] = parts
  const key = getEncryptionKey()
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, "hex"))
  decipher.setAuthTag(Buffer.from(tagHex, "hex"))
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()])
  return decrypted.toString("utf8")
}

export function signUnlockToken(userId: string, expiresAtMs: number): string {
  const key = getEncryptionKey()
  const data = `${userId}:${expiresAtMs}`
  const sig = crypto.createHmac("sha256", key).update(data).digest("hex")
  return `${data}:${sig}`
}

export function verifyUnlockToken(token: string | undefined, expectedUserId: string): boolean {
  if (!token) return false
  const parts = token.split(":")
  if (parts.length !== 3) return false
  const [userId, expiresStr, sig] = parts
  if (userId !== expectedUserId) return false

  const expiresAt = Number(expiresStr)
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false

  const key = getEncryptionKey()
  const expectedSig = crypto.createHmac("sha256", key).update(`${userId}:${expiresStr}`).digest("hex")
  try {
    return crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expectedSig, "hex"))
  } catch {
    return false
  }
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split("@")
  if (!local || !domain) return email
  const visible = local.slice(0, Math.min(2, local.length))
  return `${visible}${"*".repeat(Math.max(2, local.length - visible.length))}@${domain}`
}
