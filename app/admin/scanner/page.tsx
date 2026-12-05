"use client"

import { useEffect, useRef, useState } from "react"
import jsQR from "jsqr"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Camera, CameraOff, CheckCircle2, Loader2, QrCode, AlertTriangle, ImagePlus } from "lucide-react"
import { toast } from "sonner"

export default function AdminScannerPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: "", at: 0 })

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [ticketInput, setTicketInput] = useState("")
  const [processing, setProcessing] = useState(false)
  const [lastResult, setLastResult] = useState<any | null>(null)
  const [recentCheckIns, setRecentCheckIns] = useState<any[]>([])

  const loadRecent = async () => {
    try {
      const res = await fetch("/api/admin/scanner")
      const data = await res.json()
      if (data.success) setRecentCheckIns(data.recentCheckIns || [])
    } catch {
      // silent
    }
  }

  useEffect(() => {
    loadRecent()
    return () => {
      stopCamera()
    }
  }, [])

  const processTicket = async (code: string) => {
    const clean = code.trim().toUpperCase()
    if (!clean || processing) return
    setProcessing(true)
    try {
      const res = await fetch("/api/admin/scanner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketCode: clean }),
      })
      const data = await res.json()
      setLastResult(data)
      if (data.success) {
        toast.success(data.message || "Checked in!")
        setTicketInput("")
        await loadRecent()
      } else {
        toast.error(data.message || "Check-in failed")
      }
    } catch {
      toast.error("Network error scanning ticket")
    } finally {
      setProcessing(false)
    }
  }

  const startCamera = async () => {
    setCameraError(null)

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      const msg =
        typeof window !== "undefined" && !window.isSecureContext
          ? "Live camera requires HTTPS on mobile browsers. Use 'Scan via Camera Photo' below or open over HTTPS."
          : "Camera API is unavailable on this browser. Use 'Scan via Camera Photo' or manual entry below."
      setCameraError(msg)
      toast.error(msg)
      return
    }

    try {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch {
        // Fallback for devices that reject ideal constraints
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      }

      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        video.muted = true
        video.playsInline = true
        video.setAttribute("playsinline", "true")
        try {
          await video.play()
        } catch {
          // Some mobile browsers auto-play via autoPlay attribute once metadata loads
        }
      }
      setCameraActive(true)

      const scanFrame = async () => {
        if (!streamRef.current || !videoRef.current) return
        const vid = videoRef.current

        if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
          let decoded: string | null = null

          if (!canvasRef.current) {
            canvasRef.current = document.createElement("canvas")
          }
          const canvas = canvasRef.current
          canvas.width = vid.videoWidth
          canvas.height = vid.videoHeight
          const ctx = canvas.getContext("2d", { willReadFrequently: true })
          if (ctx) {
            ctx.drawImage(vid, 0, 0, canvas.width, canvas.height)
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const qr = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: "dontInvert",
            })
            if (qr?.data) decoded = qr.data
          }

          if (decoded) {
            const now = Date.now()
            const clean = decoded.trim().toUpperCase()
            if (clean !== lastScannedRef.current.code || now - lastScannedRef.current.at > 4000) {
              lastScannedRef.current = { code: clean, at: now }
              await processTicket(clean)
            }
          }
        }

        if (streamRef.current) {
          scanTimerRef.current = setTimeout(scanFrame, 300)
        }
      }

      scanTimerRef.current = setTimeout(scanFrame, 350)
    } catch (err: any) {
      const name = err?.name || ""
      const msg =
        name === "NotAllowedError" || name === "PermissionDeniedError"
          ? "Camera permission denied. Please allow camera access in your browser settings."
          : name === "NotFoundError"
            ? "No camera found on this device."
            : "Could not start camera. Try 'Scan via Camera Photo' or manual entry below."
      setCameraError(msg)
      toast.error(msg)
    }
  }

  const stopCamera = () => {
    if (scanTimerRef.current) {
      clearTimeout(scanTimerRef.current)
      scanTimerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }

  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    try {
      const img = new Image()
      const objectUrl = URL.createObjectURL(file)
      img.onload = async () => {
        URL.revokeObjectURL(objectUrl)
        const canvas = document.createElement("canvas")
        const maxDim = 1200
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const qr = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "attemptBoth",
        })
        if (qr?.data) {
          await processTicket(qr.data)
        } else {
          toast.error("No QR code detected in the photo. Please try a clearer shot or enter the code manually.")
        }
      }
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        toast.error("Could not read image file.")
      }
      img.src = objectUrl
    } catch {
      toast.error("Failed to scan QR image.")
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Mobile QR Attendance Scanner</h1>
        <p className="text-sm text-slate-600">
          Scan student or volunteer QR passes to mark attendance and award XP/Hours in under 1 second.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <QrCode className="w-4 h-4 text-indigo-600" />
              Camera & Manual Check-In
            </CardTitle>
            <CardDescription>Point camera at QR pass or enter ticket code manually.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center">
              <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 text-xs gap-2 p-4 text-center">
                  <Camera className="w-8 h-8" />
                  <span>Camera paused</span>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{cameraError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              {cameraActive ? (
                <Button variant="destructive" onClick={stopCamera} className="flex-1 gap-2">
                  <CameraOff className="w-4 h-4" />
                  Stop Camera
                </Button>
              ) : (
                <Button onClick={startCamera} className="flex-1 gap-2">
                  <Camera className="w-4 h-4" />
                  Start QR Camera
                </Button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoScan}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={processing}
                className="flex-1 gap-2"
              >
                <ImagePlus className="w-4 h-4" />
                Scan via Camera Photo
              </Button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                processTicket(ticketInput)
              }}
              className="flex gap-2 pt-2 border-t"
            >
              <Input
                value={ticketInput}
                onChange={(e) => setTicketInput(e.target.value)}
                placeholder="GBU-NSS-XXXXXX"
                className="uppercase font-mono"
              />
              <Button type="submit" disabled={processing || !ticketInput.trim()}>
                {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify"}
              </Button>
            </form>

            {lastResult && (
              <div
                className={`rounded-xl p-3 border text-xs flex items-start gap-2 ${
                  lastResult.success
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-amber-50 border-amber-200 text-amber-900"
                }`}
              >
                {lastResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-semibold">{lastResult.message}</p>
                  {lastResult.participant && (
                    <p className="text-slate-600">
                      {lastResult.participant.name} ({lastResult.participant.rollNo || lastResult.participant.role})
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Recent Verified Check-Ins</CardTitle>
            <CardDescription>Live feed of the latest 20 QR attendance scans.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[420px] overflow-y-auto">
            {recentCheckIns.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No QR check-ins recorded yet.</p>
            ) : (
              recentCheckIns.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs bg-white"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{item.volunteerId?.name}</p>
                    <p className="text-slate-500 truncate">
                      {item.eventId?.title} • {item.ticketCode}
                    </p>
                  </div>
                  <Badge variant="outline" className="capitalize shrink-0">
                    {item.participantType}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
