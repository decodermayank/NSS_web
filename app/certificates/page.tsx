"use client"

import React, { useState } from "react"
import Link from "next/link"
import { Search, Award, Download, CheckCircle2, ArrowLeft } from "lucide-react"

type SearchResult = {
  id: string
  certificateNumber: string
  sourceType: string
  studentName: string
  collegeName?: string
  title: string
  issuedAt: string
  downloadToken: string
}

export default function CertificateSearchPage() {
  const [query, setQuery] = useState("")
  const [sourceType, setSourceType] = useState("all")
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [searched, setSearched] = useState(false)

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    setSearched(true)
    try {
      const res = await fetch("/api/certificate/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, sourceType }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        setError(json.message || "Search failed")
        setResults([])
      } else {
        setResults(json.data || [])
      }
    } catch {
      setError("Network error. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-background py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4" /> Back to NSS Portal
        </Link>

        <div className="bg-card border rounded-2xl p-6 md:p-8 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-100 text-blue-700">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Find & Download Certificates</h1>
              <p className="text-sm text-muted-foreground">
                Search by your full name, email address, or Certificate ID.
              </p>
            </div>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <input
                type="text"
                required
                minLength={2}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Aarav Sharma or NSS-QZ-2026-0001"
                className="w-full pl-9 pr-3 py-2.5 border rounded-lg bg-background text-sm"
              />
            </div>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="px-3 py-2.5 border rounded-lg bg-background text-sm sm:w-44"
              aria-label="Certificate type"
            >
              <option value="all">All Types</option>
              <option value="event">Event</option>
              <option value="quiz">Quiz</option>
              <option value="volunteer_tenure">Volunteer Tenure</option>
            </select>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </form>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}
        </div>

        {searched && !loading && !error && (
          <div className="space-y-3">
            {results.length === 0 ? (
              <div className="bg-card border rounded-xl p-8 text-center text-muted-foreground text-sm">
                No certificates matched your search.
              </div>
            ) : (
              results.map((cert) => (
                <div
                  key={cert.id}
                  className="bg-card border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                >
                  <div className="space-y-1">
                    <span className="inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {cert.certificateNumber}
                    </span>
                    <h3 className="font-semibold text-base">{cert.studentName}</h3>
                    <p className="text-sm text-muted-foreground">{cert.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Issued on {new Date(cert.issuedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/verify-certificate?id=${encodeURIComponent(cert.certificateNumber)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm hover:bg-muted"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Verify
                    </Link>
                    <a
                      href={`/api/certificate/download?token=${encodeURIComponent(cert.downloadToken)}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                    >
                      <Download className="w-4 h-4" />
                      Download PDF
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
