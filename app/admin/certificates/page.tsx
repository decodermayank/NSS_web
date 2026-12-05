"use client"

import React, { useEffect, useState, useRef } from "react"
import { createPortal } from "react-dom"
import {
  Award,
  Upload,
  Save,
  Plus,
  Download,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  Eye,
  EyeOff,
  FileSpreadsheet,
  AlignCenterHorizontal,
  AlignLeft,
  AlignCenter,
  AlignRight,
  RotateCcw,
  Trash2,
  X,
  QrCode,
} from "lucide-react"
import { toast } from "sonner"
import {
  DEFAULT_CERTIFICATE_LAYOUT,
  type ICertificateLayoutConfig,
  type ITextElementConfig,
} from "@/lib/certificateLayout"
import { buildExcelCsv, parseCsvRows } from "@/lib/csvUtils"

type QuizSummary = {
  _id: string
  title: string
  slug: string
  certTitle?: string
  certTemplateUrl?: string
  certLayout?: ICertificateLayoutConfig
}

type CertRow = {
  _id: string
  certificateNumber: string
  sourceType: string
  studentName: string
  collegeName?: string
  email?: string
  title: string
  issuedAt: string
  downloadCount: number
  downloadToken: string
}

const ELEMENT_KEYS = ["name", "college", "title", "score", "date", "cert_id"] as const
type ElementKey = (typeof ELEMENT_KEYS)[number]
type ActiveSelection =
  | { kind: "builtin"; key: ElementKey | "qr_code" }
  | { kind: "custom"; index: number }

const FONT_CSS_MAP: Record<string, string> = {
  Arial: "Arial, Helvetica, sans-serif",
  Times: "'Times New Roman', Times, Georgia, serif",
  Courier: "'Courier New', Courier, monospace",
}

// 297mm = 841.89pt in PDF
const A4_WIDTH_PT = 841.89

export default function AdminCertificatesPage() {
  const [tab, setTab] = useState<"designer" | "issue">("designer")
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([])
  const [selectedQuizId, setSelectedQuizId] = useState<string>("")
  const [templateUrl, setTemplateUrl] = useState<string>("")
  const [layout, setLayout] = useState<ICertificateLayoutConfig>(DEFAULT_CERTIFICATE_LAYOUT)
  const [selection, setSelection] = useState<ActiveSelection>({ kind: "builtin", key: "name" })
  const [savingLayout, setSavingLayout] = useState(false)
  const [uploadingTemplate, setUploadingTemplate] = useState(false)

  // Sample data for live canvas & PDF preview
  const [sampleName, setSampleName] = useState("Aarav Sharma")
  const [sampleCollege, setSampleCollege] = useState("Gautam Buddha University")
  const [sampleTitle, setSampleTitle] = useState("Certificate of Participation")

  // Exact proportional canvas scaling
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const [canvasWidthPx, setCanvasWidthPx] = useState<number>(700)
  const [dragging, setDragging] = useState<ActiveSelection | null>(null)
  const [showCenterGuide, setShowCenterGuide] = useState(false)

  // Live PDF preview modal
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string>("")
  const [loadingPreview, setLoadingPreview] = useState(false)

  // Issue & List state
  const [certs, setCerts] = useState<CertRow[]>([])
  const [loadingCerts, setLoadingCerts] = useState(false)
  const [issuingBulk, setIssuingBulk] = useState(false)

  // Manual single/batch form
  const [manualTitle, setManualTitle] = useState("NSS Event Participation Certificate")
  const [manualSourceType, setManualSourceType] = useState<"event" | "volunteer_tenure">("event")
  const [manualPrefix, setManualPrefix] = useState("")
  const [manualRows, setManualRows] = useState(
    "Aarav Sharma, Gautam Buddha University, aarav@example.com"
  )
  const [issuingManual, setIssuingManual] = useState(false)

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const updateSize = () => setCanvasWidthPx(el.clientWidth || 700)
    updateSize()
    const obs = new ResizeObserver(updateSize)
    obs.observe(el)
    return () => obs.disconnect()
  }, [tab])

  const loadQuizzes = async () => {
    try {
      const res = await fetch("/api/admin/quizzes")
      const json = await res.json()
      if (json.success && Array.isArray(json.data)) {
        setQuizzes(json.data)
        const targetId =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("quizId") || ""
            : ""
        const chosen =
          (targetId && json.data.find((q: QuizSummary) => q._id === targetId)) ||
          json.data[0]
        if (chosen && !selectedQuizId) {
          setSelectedQuizId(chosen._id)
          setTemplateUrl(chosen.certTemplateUrl || "")
          setLayout({ ...DEFAULT_CERTIFICATE_LAYOUT, ...(chosen.certLayout || {}) })
          if (chosen.certTitle) setSampleTitle(chosen.certTitle)
        }
      }
    } catch {
      toast.error("Failed to load quizzes")
    }
  }

  const loadCertificates = async () => {
    setLoadingCerts(true)
    try {
      const res = await fetch("/api/admin/certificates/generate")
      const json = await res.json()
      if (json.success) setCerts(json.data || [])
    } catch {
      toast.error("Failed to load certificates")
    } finally {
      setLoadingCerts(false)
    }
  }

  useEffect(() => {
    loadQuizzes()
    loadCertificates()
  }, [])

  const handleSelectQuiz = (id: string) => {
    setSelectedQuizId(id)
    const q = quizzes.find((item) => item._id === id)
    if (q) {
      setTemplateUrl(q.certTemplateUrl || "")
      setLayout({ ...DEFAULT_CERTIFICATE_LAYOUT, ...(q.certLayout || {}) })
      if (q.certTitle) setSampleTitle(q.certTitle)
    }
  }

  const handleTemplateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingTemplate(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("folder", "nss-uploads/certificate-templates")
      const res = await fetch("/api/upload/cloudinary", { method: "POST", body: fd })
      const json = await res.json()
      if (json.success && json.url) {
        setTemplateUrl(json.url)
        toast.success("Template uploaded! Click Save Layout to apply.")
      } else {
        toast.error(json.message || "Upload failed")
      }
    } catch {
      toast.error("Upload failed")
    } finally {
      setUploadingTemplate(false)
    }
  }

  const handleSaveLayout = async () => {
    if (!selectedQuizId) {
      toast.error("Please select a quiz first")
      return
    }
    setSavingLayout(true)
    try {
      const res = await fetch("/api/admin/certificates/layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizId: selectedQuizId,
          certTemplateUrl: templateUrl,
          certLayout: layout,
        }),
      })
      const json = await res.json()
      if (json.success) {
        toast.success("Certificate layout saved!")
        setQuizzes((prev) =>
          prev.map((q) =>
            q._id === selectedQuizId
              ? { ...q, certTemplateUrl: templateUrl, certLayout: layout }
              : q
          )
        )
      } else {
        toast.error(json.message || "Failed to save layout")
      }
    } catch {
      toast.error("Failed to save layout")
    } finally {
      setSavingLayout(false)
    }
  }

  const handleLivePdfPreview = async () => {
    setLoadingPreview(true)
    try {
      const res = await fetch("/api/admin/certificates/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certTemplateUrl: templateUrl,
          certLayout: layout,
          sampleName,
          sampleCollege,
          sampleTitle,
          showScore: true,
        }),
      })
      if (!res.ok) {
        toast.error("Preview failed")
        return
      }
      const blob = await res.blob()
      if (previewPdfUrl) URL.revokeObjectURL(previewPdfUrl)
      setPreviewPdfUrl(URL.createObjectURL(blob))
    } catch {
      toast.error("Preview failed")
    } finally {
      setLoadingPreview(false)
    }
  }

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    let xMm = Math.max(0, Math.min(297, ((e.clientX - rect.left) / rect.width) * 297))
    const yMm = Math.max(0, Math.min(210, ((e.clientY - rect.top) / rect.height) * 210))

    // Snap to horizontal center (148.5mm) within 2.5mm
    if (Math.abs(xMm - 148.5) <= 2.5) {
      xMm = 148.5
      setShowCenterGuide(true)
    } else {
      setShowCenterGuide(false)
    }

    const roundedX = Math.round(xMm * 10) / 10
    const roundedY = Math.round(yMm * 10) / 10

    if (dragging.kind === "builtin") {
      setLayout((prev) => ({
        ...prev,
        [dragging.key]: {
          ...prev[dragging.key],
          x: roundedX,
          y: roundedY,
        },
      }))
    } else {
      setLayout((prev) => {
        const nextCustom = [...(prev.custom || [])]
        if (nextCustom[dragging.index]) {
          nextCustom[dragging.index] = {
            ...nextCustom[dragging.index],
            x: roundedX,
            y: roundedY,
          }
        }
        return { ...prev, custom: nextCustom }
      })
    }
  }

  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return
    e.preventDefault()
    const step = e.shiftKey ? 2 : 0.5
    const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0
    const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0

    const cfg: any =
      selection.kind === "builtin"
        ? layout[selection.key]
        : (layout.custom || [])[selection.index]
    if (!cfg) return
    updateActiveField({
      x: Math.round(Math.max(0, Math.min(297, cfg.x + dx)) * 10) / 10,
      y: Math.round(Math.max(0, Math.min(210, cfg.y + dy)) * 10) / 10,
    })
  }

  const addCustomTextBlock = () => {
    const newBlock: ITextElementConfig & { text: string } = {
      text: "NSS Unit - GBU",
      x: 148.5,
      y: 162,
      size: 12,
      color: "#1e293b",
      font: "Arial",
      align: "center",
      uppercase: false,
      visible: true,
      bold: false,
      italic: false,
    }
    const nextIdx = (layout.custom || []).length
    setLayout((prev) => ({
      ...prev,
      custom: [...(prev.custom || []), newBlock],
    }))
    setSelection({ kind: "custom", index: nextIdx })
  }

  const handleBulkIssueQuiz = async () => {
    if (!selectedQuizId) return toast.error("Select a quiz first")
    setIssuingBulk(true)
    try {
      const res = await fetch("/api/admin/certificates/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "quiz_bulk", quizId: selectedQuizId }),
      })
      const json = await res.json()
      if (json.success) {
        toast.success(json.message || `Issued ${json.issuedCount} certificate(s)`)
        loadCertificates()
      } else {
        toast.error(json.message || "Bulk issuance failed")
      }
    } catch {
      toast.error("Bulk issuance failed")
    } finally {
      setIssuingBulk(false)
    }
  }

  const handleManualCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const rows = parseCsvRows(text)
    const lines: string[] = []
    for (let i = 0; i < rows.length; i++) {
      const c = rows[i]
      if (i === 0 && c[0]?.toLowerCase().includes("name")) continue
      if (c[0]) lines.push(`${c[0]}, ${c[1] || ""}, ${c[2] || ""}`)
    }
    if (lines.length === 0) {
      toast.error("No valid recipient rows found in CSV.")
      return
    }
    setManualRows(lines.join("\n"))
    toast.success(`Loaded ${lines.length} recipient(s) from ${file.name}`)
  }

  const handleManualIssue = async () => {
    const rows = parseCsvRows(manualRows)
    if (!manualTitle.trim() || rows.length === 0) {
      return toast.error("Title and at least one recipient line are required")
    }

    const recipients = rows
      .filter((c) => c[0]?.trim())
      .map((c) => ({
        studentName: c[0]?.trim() || "",
        collegeName: c[1]?.trim() || "",
        email: c[2]?.trim() || "",
      }))

    setIssuingManual(true)
    try {
      const res = await fetch("/api/admin/certificates/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "manual",
          sourceType: manualSourceType,
          title: manualTitle,
          customPrefix: manualPrefix,
          templateUrl,
          layoutSnapshot: layout,
          recipients,
        }),
      })
      const json = await res.json()
      if (json.success) {
        toast.success(`Issued ${json.issuedCount} certificate(s)`)
        loadCertificates()
      } else {
        toast.error(json.message || "Failed to issue certificates")
      }
    } catch {
      toast.error("Failed to issue certificates")
    } finally {
      setIssuingManual(false)
    }
  }

  const handleExportRegistryExcel = () => {
    const csv = buildExcelCsv(
      ["Certificate ID", "Source", "Recipient Name", "College/Unit", "Email", "Title", "Issued At", "Downloads"],
      certs.map((c) => [
        c.certificateNumber,
        c.sourceType,
        c.studentName,
        c.collegeName || "",
        c.email || "",
        c.title,
        new Date(c.issuedAt).toLocaleDateString("en-IN"),
        c.downloadCount,
      ])
    )
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "nss-certificates-registry.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  const activeConfig: any =
    selection.kind === "builtin"
      ? layout[selection.key]
      : (layout.custom || [])[selection.index]

  const updateActiveField = (patch: Record<string, any>) => {
    if (selection.kind === "builtin") {
      setLayout((prev) => ({
        ...prev,
        [selection.key]: {
          ...prev[selection.key],
          ...patch,
        },
      }))
    } else {
      setLayout((prev) => {
        const nextCustom = [...(prev.custom || [])]
        if (nextCustom[selection.index]) {
          nextCustom[selection.index] = {
            ...nextCustom[selection.index],
            ...patch,
          }
        }
        return { ...prev, custom: nextCustom }
      })
    }
  }

  const ptToPx = canvasWidthPx / A4_WIDTH_PT
  const mmToPx = canvasWidthPx / 297

  const getAlignTransform = (align?: string) => {
    if (align === "left") return "translate(0%, -50%)"
    if (align === "right") return "translate(-100%, -50%)"
    return "translate(-50%, -50%)"
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Award className="w-6 h-6 text-blue-600" />
            Certificate Studio & Issuance
          </h1>
          <p className="text-sm text-muted-foreground">
            Design A4 landscape templates with exact font/coordinate scaling, preview PDFs live, and issue QR certificates.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab("designer")}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${
              tab === "designer"
                ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                : "bg-card hover:bg-muted"
            }`}
          >
            A4 Layout Designer
          </button>
          <button
            onClick={() => setTab("issue")}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${
              tab === "issue"
                ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                : "bg-card hover:bg-muted"
            }`}
          >
            Issue & Registry ({certs.length})
          </button>
        </div>
      </div>

      {tab === "designer" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Interactive A4 Canvas */}
          <div className="lg:col-span-8 bg-card border rounded-2xl p-4 md:p-5 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold uppercase text-muted-foreground">
                  Target Quiz:
                </label>
                <select
                  value={selectedQuizId}
                  onChange={(e) => handleSelectQuiz(e.target.value)}
                  className="border rounded-lg px-3 py-1.5 text-sm bg-background font-medium"
                >
                  {quizzes.length === 0 && <option value="">No quizzes created yet</option>}
                  {quizzes.map((q) => (
                    <option key={q._id} value={q._id}>
                      {q.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-muted">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingTemplate ? "Uploading..." : "Upload A4 Template"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="hidden"
                    onChange={handleTemplateUpload}
                    disabled={uploadingTemplate}
                  />
                </label>

                {templateUrl && (
                  <button
                    type="button"
                    onClick={() => setTemplateUrl("")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs text-red-600 hover:bg-red-50"
                    title="Clear custom template"
                  >
                    <X className="w-3.5 h-3.5" /> Clear
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleLivePdfPreview}
                  disabled={loadingPreview}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium hover:bg-muted"
                >
                  <Eye className="w-3.5 h-3.5 text-emerald-600" />
                  {loadingPreview ? "Rendering..." : "Live PDF Preview"}
                </button>

                <button
                  onClick={handleSaveLayout}
                  disabled={savingLayout || !selectedQuizId}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 shadow-sm"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingLayout ? "Saving..." : "Save Layout"}
                </button>
              </div>
            </div>

            {/* 297:210 Aspect Ratio Canvas */}
            <div
              ref={canvasRef}
              tabIndex={0}
              onKeyDown={handleCanvasKeyDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={() => {
                setDragging(null)
                setShowCenterGuide(false)
              }}
              onPointerLeave={() => {
                setDragging(null)
                setShowCenterGuide(false)
              }}
              className="relative w-full aspect-[297/210] border-2 border-slate-300 rounded-xl overflow-hidden bg-white select-none touch-none shadow-inner focus:outline-none focus:ring-2 focus:ring-blue-500"
              style={
                templateUrl
                  ? {
                      backgroundImage: `url(${templateUrl})`,
                      backgroundSize: "100% 100%",
                      backgroundPosition: "center",
                    }
                  : undefined
              }
            >
              {!templateUrl && (
                <div className="absolute inset-0 border-[10px] border-double border-blue-900/20 m-3 rounded-lg flex flex-col items-center justify-center text-slate-300 pointer-events-none">
                  <Award className="w-12 h-12 mb-1 opacity-40" />
                  <p className="text-xs font-medium">Default NSS Official Frame</p>
                </div>
              )}

              {/* Snap-to-center vertical guide */}
              {showCenterGuide && (
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-blue-500/70 pointer-events-none z-20" />
              )}

              {ELEMENT_KEYS.map((key) => {
                const el = layout[key]
                if (!el?.visible) return null
                const rawSample =
                  key === "name"
                    ? sampleName || "Student Name"
                    : key === "college"
                      ? sampleCollege || "Gautam Buddha University"
                      : key === "title"
                        ? sampleTitle || "Certificate of Participation"
                        : key === "score"
                          ? (el as { format?: string }).format || "Score: 9/10 (90%)"
                          : key === "date"
                            ? "Issued: 05 Dec 2026"
                            : "ID: NSS-QZ-2026-0001"

                const isSelected = selection.kind === "builtin" && selection.key === key

                return (
                  <div
                    key={key}
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      setSelection({ kind: "builtin", key })
                      setDragging({ kind: "builtin", key })
                    }}
                    style={{
                      left: `${(el.x / 297) * 100}%`,
                      top: `${(el.y / 210) * 100}%`,
                      transform: getAlignTransform(el.align),
                      color: el.color,
                      fontFamily: FONT_CSS_MAP[el.font] || FONT_CSS_MAP.Arial,
                      fontWeight: el.bold ? 700 : 400,
                      fontStyle: el.italic ? "italic" : "normal",
                      textTransform: el.uppercase ? "uppercase" : "none",
                      fontSize: `${Math.max(7, (el.size || 12) * ptToPx)}px`,
                      lineHeight: 1.15,
                    }}
                    className={`absolute cursor-move px-1.5 py-0.5 rounded whitespace-nowrap transition-shadow ${
                      isSelected
                        ? "ring-2 ring-blue-600 bg-blue-500/10 z-10"
                        : "hover:ring-1 hover:ring-slate-400"
                    }`}
                  >
                    {rawSample}
                  </div>
                )
              })}

              {(layout.custom || []).map((cel, idx) => {
                if (!cel?.visible) return null
                const isSelected = selection.kind === "custom" && selection.index === idx
                return (
                  <div
                    key={`custom-${idx}`}
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      setSelection({ kind: "custom", index: idx })
                      setDragging({ kind: "custom", index: idx })
                    }}
                    style={{
                      left: `${(cel.x / 297) * 100}%`,
                      top: `${(cel.y / 210) * 100}%`,
                      transform: getAlignTransform(cel.align),
                      color: cel.color,
                      fontFamily: FONT_CSS_MAP[cel.font] || FONT_CSS_MAP.Arial,
                      fontWeight: cel.bold ? 700 : 400,
                      fontStyle: cel.italic ? "italic" : "normal",
                      textTransform: cel.uppercase ? "uppercase" : "none",
                      fontSize: `${Math.max(7, (cel.size || 12) * ptToPx)}px`,
                      lineHeight: 1.15,
                    }}
                    className={`absolute cursor-move px-1.5 py-0.5 rounded whitespace-nowrap ${
                      isSelected
                        ? "ring-2 ring-purple-600 bg-purple-500/10 z-10"
                        : "hover:ring-1 hover:ring-slate-400"
                    }`}
                  >
                    {cel.text || "Custom Text"}
                  </div>
                )
              })}

              {layout.qr_code?.visible && (
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    setSelection({ kind: "builtin", key: "qr_code" })
                    setDragging({ kind: "builtin", key: "qr_code" })
                  }}
                  style={{
                    left: `${(layout.qr_code.x / 297) * 100}%`,
                    top: `${(layout.qr_code.y / 210) * 100}%`,
                    width: `${(layout.qr_code.size || 26) * mmToPx}px`,
                    height: `${(layout.qr_code.size || 26) * mmToPx}px`,
                    transform: "translate(-50%, -50%)",
                  }}
                  className={`absolute cursor-move bg-white border flex flex-col items-center justify-center text-[10px] font-mono text-slate-700 rounded ${
                    selection.kind === "builtin" && selection.key === "qr_code"
                      ? "ring-2 ring-blue-600 border-blue-600 z-10"
                      : "border-slate-400"
                  }`}
                >
                  <QrCode className="w-1/2 h-1/2 text-slate-800" />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                Drag elements or click canvas & use <strong>Arrow Keys</strong> (Shift + Arrow for 2mm) to nudge.
              </span>
              <span>A4 Landscape: 297mm × 210mm</span>
            </div>
          </div>

          {/* Right: Element Inspector & Sample Text */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-card border rounded-2xl p-4 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
                  Fields & Elements
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={addCustomTextBlock}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium hover:bg-muted"
                  >
                    <Plus className="w-3 h-3" /> Custom Text
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLayout(DEFAULT_CERTIFICATE_LAYOUT)
                      setSelection({ kind: "builtin", key: "name" })
                      toast.info("Reset to default layout")
                    }}
                    className="p-1.5 rounded-md border text-xs hover:bg-muted"
                    title="Reset to default layout"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[...ELEMENT_KEYS, "qr_code" as const].map((k) => {
                  const isVis = layout[k]?.visible
                  const isSel = selection.kind === "builtin" && selection.key === k
                  return (
                    <button
                      key={k}
                      onClick={() => setSelection({ kind: "builtin", key: k })}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition ${
                        isSel
                          ? "bg-blue-600 text-white border-blue-600"
                          : isVis
                            ? "bg-background hover:bg-muted"
                            : "bg-muted/40 text-muted-foreground opacity-70"
                      }`}
                    >
                      {isVis ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {k}
                    </button>
                  )
                })}
                {(layout.custom || []).map((_, idx) => (
                  <button
                    key={`c-btn-${idx}`}
                    onClick={() => setSelection({ kind: "custom", index: idx })}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                      selection.kind === "custom" && selection.index === idx
                        ? "bg-purple-600 text-white border-purple-600"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    custom #{idx + 1}
                  </button>
                ))}
              </div>

              {activeConfig && (
                <div className="space-y-3 pt-3 border-t text-sm">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={activeConfig.visible}
                        onChange={(e) => updateActiveField({ visible: e.target.checked })}
                      />
                      <span>Visible on PDF</span>
                    </label>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateActiveField({ x: 148.5 })}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border text-xs hover:bg-muted"
                        title="Center horizontally (148.5mm)"
                      >
                        <AlignCenterHorizontal className="w-3.5 h-3.5" /> Center X
                      </button>
                      {selection.kind === "custom" && (
                        <button
                          type="button"
                          onClick={() => {
                            setLayout((prev) => ({
                              ...prev,
                              custom: (prev.custom || []).filter((_, i) => i !== selection.index),
                            }))
                            setSelection({ kind: "builtin", key: "name" })
                          }}
                          className="p-1 rounded border text-red-600 hover:bg-red-50"
                          title="Delete custom field"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {selection.kind === "custom" && (
                    <div>
                      <label className="text-xs text-muted-foreground">
                        Custom Text (placeholders: {"{name}"}, {"{college}"}, {"{title}"}, {"{score}"}, {"{date}"}, {"{cert_id}"})
                      </label>
                      <input
                        value={activeConfig.text || ""}
                        onChange={(e) => updateActiveField({ text: e.target.value })}
                        className="w-full border rounded-md px-2.5 py-1.5 mt-1 bg-background text-sm"
                      />
                    </div>
                  )}

                  {selection.kind === "builtin" && selection.key === "score" && (
                    <div>
                      <label className="text-xs text-muted-foreground">
                        Score Format ({"{score}"}, {"{percentage}"})
                      </label>
                      <input
                        value={activeConfig.format || "Score: {score} ({percentage})"}
                        onChange={(e) => updateActiveField({ format: e.target.value })}
                        className="w-full border rounded-md px-2.5 py-1.5 mt-1 bg-background text-sm"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-muted-foreground">X (mm / 297)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={activeConfig.x}
                        onChange={(e) => updateActiveField({ x: Number(e.target.value) })}
                        className="w-full border rounded-md px-2.5 py-1 bg-background text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Y (mm / 210)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={activeConfig.y}
                        onChange={(e) => updateActiveField({ y: Number(e.target.value) })}
                        className="w-full border rounded-md px-2.5 py-1 bg-background text-sm"
                      />
                    </div>
                  </div>

                  {selection.kind === "builtin" && selection.key === "qr_code" ? (
                    <div>
                      <label className="text-xs text-muted-foreground">QR Size (mm)</label>
                      <input
                        type="number"
                        min={10}
                        max={80}
                        value={layout.qr_code.size}
                        onChange={(e) => updateActiveField({ size: Number(e.target.value) })}
                        className="w-full border rounded-md px-2.5 py-1 bg-background text-sm"
                      />
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs text-muted-foreground">
                            Font Size ({activeConfig.size}pt)
                          </label>
                          <input
                            type="number"
                            min={6}
                            max={72}
                            value={activeConfig.size}
                            onChange={(e) => updateActiveField({ size: Number(e.target.value) })}
                            className="w-full border rounded-md px-2.5 py-1 bg-background text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-muted-foreground">Color</label>
                          <input
                            type="color"
                            value={activeConfig.color}
                            onChange={(e) => updateActiveField({ color: e.target.value })}
                            className="w-full h-8 border rounded-md px-1 bg-background cursor-pointer"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-xs text-muted-foreground">Font Family</label>
                        <select
                          value={activeConfig.font}
                          onChange={(e) => updateActiveField({ font: e.target.value })}
                          className="w-full border rounded-md px-2.5 py-1.5 bg-background text-sm mt-0.5"
                        >
                          <option value="Arial">Arial (Sans-Serif)</option>
                          <option value="Times">Times New Roman (Serif)</option>
                          <option value="Courier">Courier (Monospace)</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="inline-flex rounded-md border overflow-hidden">
                          {(["left", "center", "right"] as const).map((al) => (
                            <button
                              key={al}
                              type="button"
                              onClick={() => updateActiveField({ align: al })}
                              className={`p-1.5 ${
                                (activeConfig.align || "center") === al
                                  ? "bg-blue-600 text-white"
                                  : "hover:bg-muted"
                              }`}
                              title={`Align ${al}`}
                            >
                              {al === "left" ? (
                                <AlignLeft className="w-3.5 h-3.5" />
                              ) : al === "right" ? (
                                <AlignRight className="w-3.5 h-3.5" />
                              ) : (
                                <AlignCenter className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ))}
                        </div>

                        <div className="inline-flex rounded-md border overflow-hidden text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => updateActiveField({ bold: !activeConfig.bold })}
                            className={`px-2.5 py-1 ${
                              activeConfig.bold ? "bg-blue-600 text-white" : "hover:bg-muted"
                            }`}
                            title="Bold"
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => updateActiveField({ italic: !activeConfig.italic })}
                            className={`px-2.5 py-1 italic border-l ${
                              activeConfig.italic ? "bg-blue-600 text-white" : "hover:bg-muted"
                            }`}
                            title="Italic"
                          >
                            I
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveField({ uppercase: !activeConfig.uppercase })
                            }
                            className={`px-2 py-1 border-l ${
                              activeConfig.uppercase ? "bg-blue-600 text-white" : "hover:bg-muted"
                            }`}
                            title="Uppercase"
                          >
                            AA
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Live Sample Preview Data */}
            <div className="bg-card border rounded-2xl p-4 space-y-2.5 shadow-sm text-xs">
              <h3 className="font-semibold uppercase tracking-wider text-muted-foreground">
                Live Preview Sample Data
              </h3>
              <input
                value={sampleName}
                onChange={(e) => setSampleName(e.target.value)}
                placeholder="Sample Student Name (EN or हिन्दी)"
                className="w-full border rounded-md px-2.5 py-1.5 bg-background text-sm"
              />
              <input
                value={sampleCollege}
                onChange={(e) => setSampleCollege(e.target.value)}
                placeholder="Sample College / Unit"
                className="w-full border rounded-md px-2.5 py-1.5 bg-background text-sm"
              />
              <input
                value={sampleTitle}
                onChange={(e) => setSampleTitle(e.target.value)}
                placeholder="Sample Certificate Title"
                className="w-full border rounded-md px-2.5 py-1.5 bg-background text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {tab === "issue" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Bulk Issue for Quiz */}
            <div className="bg-card border rounded-xl p-5 space-y-3">
              <h2 className="font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600" />
                Bulk Issue Quiz Certificates
              </h2>
              <p className="text-xs text-muted-foreground">
                Issues certificates for all qualified submitted attempts of the selected quiz that do not yet have a certificate.
              </p>
              <select
                value={selectedQuizId}
                onChange={(e) => setSelectedQuizId(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm bg-background"
              >
                {quizzes.map((q) => (
                  <option key={q._id} value={q._id}>
                    {q.title}
                  </option>
                ))}
              </select>
              <button
                onClick={handleBulkIssueQuiz}
                disabled={issuingBulk || !selectedQuizId}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {issuingBulk ? "Issuing..." : "Generate Qualified Certificates"}
              </button>
            </div>

            {/* Manual / Event / Tenure Issuance */}
            <div className="bg-card border rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold flex items-center gap-2">
                  <Plus className="w-4 h-4 text-emerald-600" />
                  Manual / Event / Tenure Issuance
                </h2>
                <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs hover:bg-muted">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Upload CSV
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={handleManualCsvUpload}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={manualSourceType}
                  onChange={(e) => setManualSourceType(e.target.value as any)}
                  className="border rounded px-2.5 py-1.5 text-sm bg-background"
                >
                  <option value="event">NSS Event</option>
                  <option value="volunteer_tenure">Volunteer Tenure</option>
                </select>
                <input
                  placeholder="Prefix (optional, e.g. NSS-EVT-)"
                  value={manualPrefix}
                  onChange={(e) => setManualPrefix(e.target.value)}
                  className="border rounded px-2.5 py-1.5 text-sm bg-background"
                />
              </div>
              <input
                placeholder="Certificate Title"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                className="w-full border rounded px-3 py-1.5 text-sm bg-background"
              />
              <textarea
                rows={3}
                placeholder="One per line: Student Name, College/Unit, Email"
                value={manualRows}
                onChange={(e) => setManualRows(e.target.value)}
                className="w-full border rounded px-3 py-2 text-xs font-mono bg-background"
              />
              <button
                onClick={handleManualIssue}
                disabled={issuingManual}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
              >
                {issuingManual ? "Issuing..." : "Issue Certificate(s)"}
              </button>
            </div>
          </div>

          {/* Registry Table */}
          <div className="bg-card border rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Issued Certificates Registry</h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleExportRegistryExcel}
                  disabled={certs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium text-emerald-700 hover:bg-muted disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel (.csv)
                </button>
                <button
                  onClick={loadCertificates}
                  className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingCerts ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3">Cert ID</th>
                    <th className="py-2 pr-3">Recipient</th>
                    <th className="py-2 pr-3">Title</th>
                    <th className="py-2 pr-3">Issued</th>
                    <th className="py-2 pr-3">Downloads</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {certs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-muted-foreground">
                        No certificates issued yet.
                      </td>
                    </tr>
                  ) : (
                    certs.map((c) => (
                      <tr key={c._id} className="border-b last:border-0">
                        <td className="py-2.5 pr-3 font-mono text-xs">{c.certificateNumber}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium">{c.studentName}</div>
                          {c.collegeName && (
                            <div className="text-xs text-muted-foreground">{c.collegeName}</div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">{c.title}</td>
                        <td className="py-2.5 pr-3 text-xs">
                          {new Date(c.issuedAt).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">{c.downloadCount}</td>
                        <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPdfUrl(
                                `/api/certificate/download?token=${encodeURIComponent(c.downloadToken)}&inline=1`
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs text-slate-700 hover:underline"
                          >
                            <Eye className="w-3.5 h-3.5" /> Preview
                          </button>
                          <a
                            href={`/api/certificate/download?token=${encodeURIComponent(c.downloadToken)}`}
                            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" /> PDF
                          </a>
                          <a
                            href={`/verify-certificate?id=${encodeURIComponent(c.certificateNumber)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:underline"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm(`Revoke certificate ${c.certificateNumber}?`)) return
                              const res = await fetch(`/api/admin/certificates/generate?id=${c._id}`, {
                                method: "DELETE",
                              })
                              const j = await res.json()
                              if (j.success) {
                                toast.success("Certificate revoked")
                                loadCertificates()
                              } else {
                                toast.error(j.message || "Failed to revoke")
                              }
                            }}
                            className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Live PDF Preview Modal */}
      {previewPdfUrl &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-[100]">
            <div className="bg-card border rounded-2xl max-w-4xl w-full max-h-[90dvh] flex flex-col p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between shrink-0">
                <h3 className="font-bold text-sm">Live A4 PDF Preview</h3>
                <button
                  onClick={() => {
                    URL.revokeObjectURL(previewPdfUrl)
                    setPreviewPdfUrl("")
                  }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <iframe
                src={previewPdfUrl}
                className="w-full h-[65dvh] sm:h-[520px] rounded-lg border bg-white"
                title="Live Certificate PDF Preview"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
