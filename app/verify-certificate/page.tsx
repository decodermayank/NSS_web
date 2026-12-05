"use client"

import React, { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { CheckCircle2, XCircle, Download, Share2, Award, ArrowLeft } from "lucide-react"

type VerifiedCert = {
  id: string
  certificateNumber: string
  sourceType: string
  studentName: string
  collegeName?: string
  title: string
  issuedAt: string
  showScore: boolean
  score?: number
  totalPoints?: number
  percentage?: number
  downloadToken: string
  verifyUrl: string
  linkedInUrl: string
}

function VerifyContent() {
  const searchParams = useSearchParams()
  const initialId = searchParams.get("id") || ""
  const [certIdInput, setCertIdInput] = useState(initialId)
  const [loading, setLoading] = useState(Boolean(initialId))
  const [cert, setCert] = useState<VerifiedCert | null>(null)
  const [error, setError] = useState("")

  const verify = async (idToVerify: string) => {
    if (!idToVerify.trim()) return
    setLoading(true)
    setError("")
    setCert(null)
    try {
      const res = await fetch(`/api/certificates/verify?id=${encodeURIComponent(idToVerify.trim())}`)
      const json = await res.json()
      if (json.verified && json.data) {
        setCert(json.data)
      } else {
        setError(json.message || "Certificate not found or invalid.")
      }
    } catch {
      setError("Unable to verify certificate right now.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (initialId) verify(initialId)
  }, [initialId])

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-background py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/certificates"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" /> Search All Certificates
          </Link>
        </div>

        {/* Manual lookup box */}
        <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-4">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-600" />
            NSS Certificate Verification
          </h1>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              verify(certIdInput)
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={certIdInput}
              onChange={(e) => setCertIdInput(e.target.value)}
              placeholder="Enter Certificate ID (e.g. NSS-QZ-2026-0001)"
              className="flex-1 border rounded-lg px-3 py-2 text-sm bg-background"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify"}
            </button>
          </form>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-center gap-3 text-red-700">
            <XCircle className="w-6 h-6 shrink-0" />
            <div>
              <h2 className="font-semibold">Verification Failed</h2>
              <p className="text-sm">{error}</p>
            </div>
          </div>
        )}

        {cert && (
          <div className="space-y-6">
            <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Verified Authentic Credential
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Recipient</p>
                  <p className="text-lg font-bold">{cert.studentName}</p>
                  {cert.collegeName && (
                    <p className="text-sm text-muted-foreground">{cert.collegeName}</p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Credential</p>
                  <p className="font-semibold">{cert.title}</p>
                  <p className="text-xs font-mono text-muted-foreground mt-1">
                    ID: {cert.certificateNumber} · Issued{" "}
                    {new Date(cert.issuedAt).toLocaleDateString()}
                  </p>
                  {cert.showScore && cert.score !== undefined && (
                    <p className="text-xs font-medium text-blue-600 mt-1">
                      Score: {cert.score}
                      {cert.totalPoints ? `/${cert.totalPoints}` : ""} (
                      {cert.percentage ?? 0}%)
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-3 border-t">
                <a
                  href={`/api/certificate/download?token=${encodeURIComponent(cert.downloadToken)}`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </a>
                <a
                  href={cert.linkedInUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A66C2] text-white text-sm font-medium hover:opacity-95"
                >
                  <Share2 className="w-4 h-4" /> Add to LinkedIn
                </a>
              </div>
            </div>

            {/* Inline PDF Preview */}
            <div className="bg-card border rounded-2xl p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-muted-foreground mb-3">
                Certificate Preview
              </p>
              <iframe
                src={`/api/certificate/download?token=${encodeURIComponent(cert.downloadToken)}&inline=1`}
                className="w-full h-[500px] rounded-lg border bg-white"
                title="Certificate Preview"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function VerifyCertificatePage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm">Loading verification...</div>}>
      <VerifyContent />
    </Suspense>
  )
}
