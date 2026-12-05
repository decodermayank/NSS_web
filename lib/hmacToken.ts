import crypto from "crypto"

function getSecret(): string {
  return (
    process.env.CERT_HMAC_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "nss-gbu-certificate-hmac-secret"
  )
}

export function signCertificateToken(
  certId: string,
  ttlSeconds: number = 24 * 60 * 60
): string {
  const expiry = Math.floor(Date.now() / 1000) + ttlSeconds
  const payload = `${certId}|${expiry}`
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("hex")
  const raw = `${payload}|${sig}`
  return Buffer.from(raw, "utf8").toString("base64url")
}

export function verifyCertificateToken(
  token: string
): { valid: true; certId: string } | { valid: false; reason: string } {
  try {
    if (!token) return { valid: false, reason: "Missing token" }
    const decoded = Buffer.from(token, "base64url").toString("utf8")
    const parts = decoded.split("|")
    if (parts.length !== 3) {
      return { valid: false, reason: "Malformed token" }
    }
    const [certId, expiryStr, providedSig] = parts
    const expiry = Number.parseInt(expiryStr, 10)
    if (!certId || Number.isNaN(expiry)) {
      return { valid: false, reason: "Invalid token payload" }
    }
    if (Math.floor(Date.now() / 1000) > expiry) {
      return { valid: false, reason: "Token expired" }
    }

    const expectedSig = crypto
      .createHmac("sha256", getSecret())
      .update(`${certId}|${expiry}`)
      .digest("hex")

    const a = Buffer.from(providedSig, "utf8")
    const b = Buffer.from(expectedSig, "utf8")
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: "Invalid signature" }
    }

    return { valid: true, certId }
  } catch {
    return { valid: false, reason: "Token verification failed" }
  }
}
