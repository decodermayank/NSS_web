"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import ProtectedRoute from "@/components/auth/ProtectedRoute"
import AdminHeader from "@/components/admin/AdminHeader"
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileArchive,
  FileJson,
  HardDriveDownload,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react"

interface CollectionStat {
  name: string
  count: number
}

interface BackupOverview {
  database: string
  collections: CollectionStat[]
  totalCollections: number
  totalDocuments: number
  checkedAt: string
}

export default function DatabaseBackupPage() {
  const [overview, setOverview] = useState<BackupOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [format, setFormat] = useState<"gz" | "json">("gz")
  const [selectedCollections, setSelectedCollections] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const fetchOverview = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const res = await fetch("/api/admin/system/backup", { cache: "no-store" })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setErrorMessage(data.message || "Failed to load database overview.")
        return
      }
      setOverview(data)
      setSelectedCollections((prev) => {
        const available = new Set<string>(data.collections.map((c: CollectionStat) => c.name))
        const preserved = prev.filter((name) => available.has(name))
        return preserved.length > 0 ? preserved : data.collections.map((c: CollectionStat) => c.name)
      })
    } catch (err) {
      console.error(err)
      setErrorMessage("Unable to fetch database statistics right now.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOverview()
  }, [fetchOverview])

  const filteredCollections = useMemo(() => {
    if (!overview) return []
    const q = searchQuery.trim().toLowerCase()
    if (!q) return overview.collections
    return overview.collections.filter((c) => c.name.toLowerCase().includes(q))
  }, [overview, searchQuery])

  const selectedDocCount = useMemo(() => {
    if (!overview) return 0
    const selectedSet = new Set(selectedCollections)
    return overview.collections
      .filter((c) => selectedSet.has(c.name))
      .reduce((sum, c) => sum + c.count, 0)
  }, [overview, selectedCollections])

  const allSelected =
    !!overview &&
    overview.collections.length > 0 &&
    selectedCollections.length === overview.collections.length

  const toggleCollection = (name: string) => {
    setSelectedCollections((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    )
  }

  const selectAll = () => {
    if (!overview) return
    setSelectedCollections(overview.collections.map((c) => c.name))
  }

  const clearSelection = () => {
    setSelectedCollections([])
  }

  const handleDownload = async () => {
    if (!overview || selectedCollections.length === 0) {
      setErrorMessage("Please select at least one collection to back up.")
      return
    }

    setDownloading(true)
    setErrorMessage(null)
    setStatusMessage(null)

    try {
      const params = new URLSearchParams({
        download: "1",
        format,
      })

      if (!allSelected) {
        params.set("collections", selectedCollections.join(","))
      }

      const res = await fetch(`/api/admin/system/backup?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      })

      if (!res.ok) {
        let message = "Failed to generate database backup."
        try {
          const errData = await res.json()
          if (errData?.message) message = errData.message
        } catch {
          // ignore non-JSON error body
        }
        setErrorMessage(message)
        return
      }

      const blob = await res.blob()
      const disposition = res.headers.get("Content-Disposition") || ""
      const filenameMatch = disposition.match(/filename="([^"]+)"/)
      const fallbackName = `nss-db-backup.${format === "gz" ? "json.gz" : "json"}`
      const filename = filenameMatch?.[1] || fallbackName

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      setStatusMessage(
        `Backup downloaded: ${filename} (${selectedCollections.length} collection${
          selectedCollections.length === 1 ? "" : "s"
        }, ${selectedDocCount.toLocaleString()} documents).`,
      )
    } catch (err) {
      console.error(err)
      setErrorMessage("An error occurred while downloading the backup.")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <ProtectedRoute requiredRole="admin">
      <AdminHeader
        title="Database Backup"
        subtitle="Download encrypted-safe MongoDB Extended JSON backups (Super Admin only)"
      />

      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        {/* Security notice */}
        <div className="bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-semibold">Sensitive Data Notice</p>
            <p className="text-amber-800 dark:text-amber-300/90">
              Database backups contain full collection records including user accounts, hashed credentials, and
              volunteer applications. Store downloaded files in a secure, access-restricted location.
            </p>
          </div>
        </div>

        {/* Status / Error banners */}
        {errorMessage && (
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl p-4 text-sm text-red-700 dark:text-red-300">
            {errorMessage}
          </div>
        )}
        {statusMessage && (
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Database</span>
              <Database className="w-4 h-4 text-primary" />
            </div>
            <p className="mt-2 text-xl font-bold text-foreground truncate">
              {loading ? "Loading..." : overview?.database || "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Super Admin Access Only
            </p>
          </div>

          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Collections</span>
              <FileArchive className="w-4 h-4 text-primary" />
            </div>
            <p className="mt-2 text-xl font-bold text-foreground">
              {loading ? "—" : `${selectedCollections.length} / ${overview?.totalCollections ?? 0}`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Selected for export</p>
          </div>

          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Documents</span>
              <HardDriveDownload className="w-4 h-4 text-primary" />
            </div>
            <p className="mt-2 text-xl font-bold text-foreground">
              {loading ? "—" : selectedDocCount.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {overview ? `Out of ${overview.totalDocuments.toLocaleString()} total` : "Checking records..."}
            </p>
          </div>
        </div>

        {/* Format & Download Controls */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Export Configuration</h2>
              <p className="text-sm text-muted-foreground">
                Exports preserve MongoDB types (ObjectId, Date, Binary) using Extended JSON (EJSON).
              </p>
            </div>
            <button
              type="button"
              onClick={fetchOverview}
              disabled={loading || downloading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border bg-background hover:bg-muted text-sm font-medium disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh Stats
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setFormat("gz")}
              className={`text-left p-4 rounded-xl border transition-all ${
                format === "gz"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 font-semibold text-foreground">
                  <FileArchive className="w-4 h-4 text-primary" />
                  Compressed GZIP (.json.gz)
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  Recommended
                </span>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Much smaller download size (~80–90% smaller). Extract with any zip/gzip tool or{" "}
                <code>gunzip</code>.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFormat("json")}
              className={`text-left p-4 rounded-xl border transition-all ${
                format === "json"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center gap-2.5 font-semibold text-foreground">
                <FileJson className="w-4 h-4 text-primary" />
                Plain JSON (.json)
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Formatted, human-readable Extended JSON file that can be opened directly in any editor.
              </p>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-border">
            <p className="text-xs text-muted-foreground">
              {overview?.checkedAt
                ? `Last checked: ${new Date(overview.checkedAt).toLocaleString()}`
                : "Checking database..."}
            </p>
            <button
              type="button"
              onClick={handleDownload}
              disabled={loading || downloading || selectedCollections.length === 0}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {downloading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Backup...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  {allSelected
                    ? `Download Full Backup (.${format === "gz" ? "json.gz" : "json"})`
                    : `Download Selected (${selectedCollections.length})`}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Collection Selection */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Collections</h2>
              <p className="text-sm text-muted-foreground">
                Choose which collections to include in this backup.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAll}
                disabled={loading || !overview}
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={clearSelection}
                disabled={loading || selectedCollections.length === 0}
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter collections by name..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-border bg-input text-sm"
            />
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center text-muted-foreground gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading database collections...
            </div>
          ) : filteredCollections.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No collections match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCollections.map((col) => {
                const checked = selectedCollections.includes(col.name)
                return (
                  <label
                    key={col.name}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? "border-primary/60 bg-primary/5"
                        : "border-border hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCollection(col.name)}
                        className="rounded border-border text-primary focus:ring-primary"
                      />
                      <span className="text-sm font-medium text-foreground truncate">{col.name}</span>
                    </div>
                    <span className="text-xs font-mono text-muted-foreground ml-2 shrink-0">
                      {col.count.toLocaleString()}
                    </span>
                  </label>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  )
}
