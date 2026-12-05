"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { ImagePlus, Trash2, Loader2, Crop, ZoomIn, ZoomOut, Move, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "sonner"

interface EventPosterUploaderProps {
  value?: string
  onChange: (url: string) => void
}

const OUTPUT_WIDTH = 1280
const OUTPUT_HEIGHT = 720 // 16:9 standard landscape poster

export default function EventPosterUploader({ value, onChange }: EventPosterUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const cropBoxRef = useRef<HTMLDivElement | null>(null)

  const [cropOpen, setCropOpen] = useState(false)
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null)
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStartRef = useRef({ x: 0, y: 0, startX: 0, startY: 0 })
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    return () => {
      if (rawImageUrl) URL.revokeObjectURL(rawImageUrl)
    }
  }, [rawImageUrl])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (JPG, PNG, or WebP).")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image size must be under 10 MB.")
      return
    }

    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      if (rawImageUrl) URL.revokeObjectURL(rawImageUrl)
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight })
      setRawImageUrl(objectUrl)
      setZoom(1)
      setOffset({ x: 0, y: 0 })
      setCropOpen(true)
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      toast.error("Could not load selected image.")
    }
    img.src = objectUrl
  }

  // Clamp pan offset so the image always covers the 16:9 crop frame
  const clampOffset = (nextX: number, nextY: number, currentZoom: number) => {
    const box = cropBoxRef.current
    if (!box || !naturalSize.width || !naturalSize.height) return { x: 0, y: 0 }

    const boxW = box.clientWidth
    const boxH = box.clientHeight
    const baseScale = Math.max(boxW / naturalSize.width, boxH / naturalSize.height)
    const renderedW = naturalSize.width * baseScale * currentZoom
    const renderedH = naturalSize.height * baseScale * currentZoom

    const maxOffsetX = Math.max(0, (renderedW - boxW) / 2)
    const maxOffsetY = Math.max(0, (renderedH - boxH) / 2)

    return {
      x: Math.min(maxOffsetX, Math.max(-maxOffsetX, nextX)),
      y: Math.min(maxOffsetY, Math.max(-maxOffsetY, nextY)),
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startX: offset.x,
      startY: offset.y,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    const dx = e.clientX - dragStartRef.current.x
    const dy = e.clientY - dragStartRef.current.y
    setOffset(clampOffset(dragStartRef.current.startX + dx, dragStartRef.current.startY + dy, zoom))
  }

  const handlePointerUp = () => {
    setDragging(false)
  }

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom)
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom))
  }

  const handleCropAndUpload = async () => {
    if (!rawImageUrl || !cropBoxRef.current) return
    setUploading(true)
    try {
      const img = new Image()
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error("Image load failed"))
        img.src = rawImageUrl
      })

      const boxW = cropBoxRef.current.clientWidth
      const boxH = cropBoxRef.current.clientHeight
      const baseScale = Math.max(boxW / img.naturalWidth, boxH / img.naturalHeight)
      const totalScale = baseScale * zoom

      // Map crop box corners back into source image coordinates
      const renderedW = img.naturalWidth * totalScale
      const renderedH = img.naturalHeight * totalScale
      const imgLeftInBox = (boxW - renderedW) / 2 + offset.x
      const imgTopInBox = (boxH - renderedH) / 2 + offset.y

      const sx = Math.max(0, -imgLeftInBox / totalScale)
      const sy = Math.max(0, -imgTopInBox / totalScale)
      const sWidth = Math.min(img.naturalWidth - sx, boxW / totalScale)
      const sHeight = Math.min(img.naturalHeight - sy, boxH / totalScale)

      const canvas = document.createElement("canvas")
      canvas.width = OUTPUT_WIDTH
      canvas.height = OUTPUT_HEIGHT
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("Canvas context unavailable")

      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT)
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT)

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9),
      )
      if (!blob) throw new Error("Failed to process cropped image")

      const form = new FormData()
      form.append("file", new File([blob], `event-poster-${Date.now()}.jpg`, { type: "image/jpeg" }))
      form.append("folder", "nss-uploads/event-posters")

      const res = await fetch("/api/upload/cloudinary", {
        method: "POST",
        body: form,
      })
      const data = await res.json()
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.message || "Poster upload failed")
      }

      onChange(data.url)
      toast.success("Event poster cropped & uploaded (16:9)")
      setCropOpen(false)
    } catch (err: any) {
      toast.error(err?.message || "Failed to crop and upload poster")
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-semibold text-foreground">
            Event Poster / Banner (Optional)
          </label>
          <p className="text-[11px] text-muted-foreground">
            Recommended: <span className="font-medium text-foreground">16:9 Landscape</span> (1280×720 or 1600×900 px). Auto-crops to uniform 16:9.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          onChange={handleFileSelect}
          className="hidden"
        />

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="gap-1.5 text-xs"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            {value ? "Change Poster" : "Upload & Crop Poster"}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange("")}
              className="gap-1 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </Button>
          )}
        </div>
      </div>

      {value ? (
        <div className="relative aspect-video w-full max-w-md overflow-hidden rounded-xl border border-border bg-muted/30 shadow-xs">
          <img
            src={value}
            alt="Event poster preview"
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
            16:9 • 1280×720
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full max-w-md aspect-[16/6] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-5 text-center transition-colors hover:bg-muted/40"
        >
          <ImagePlus className="w-6 h-6 text-muted-foreground" />
          <span className="text-xs font-medium text-foreground">Click to upload event poster</span>
          <span className="text-[11px] text-muted-foreground">
            Interactive 16:9 cropper opens automatically • If skipped, event page uses a clean branded banner
          </span>
        </button>
      )}

      {/* 16:9 Crop Dialog */}
      <Dialog open={cropOpen} onOpenChange={(open) => !uploading && setCropOpen(open)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crop className="w-4 h-4 text-primary" />
              Crop Event Poster (16:9 Standard)
            </DialogTitle>
            <DialogDescription>
              Drag to reposition and use the zoom slider. Output is standardized to 1280×720 px (16:9).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div
              ref={cropBoxRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative aspect-video w-full overflow-hidden rounded-xl border-2 border-primary/50 bg-slate-950 cursor-grab active:cursor-grabbing select-none touch-none"
            >
              {rawImageUrl && naturalSize.width > 0 && (
                <img
                  src={rawImageUrl}
                  alt="Crop preview"
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width:
                      naturalSize.width / naturalSize.height >= 16 / 9
                        ? `${(naturalSize.width / naturalSize.height / (16 / 9)) * 100}%`
                        : "100%",
                    height:
                      naturalSize.width / naturalSize.height >= 16 / 9
                        ? "100%"
                        : `${((16 / 9) / (naturalSize.width / naturalSize.height)) * 100}%`,
                    maxWidth: "none",
                    maxHeight: "none",
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
                    transformOrigin: "center center",
                  }}
                />
              )}

              {/* Subtle rule-of-thirds grid overlay */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/15" />
                ))}
              </div>

              <div className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[11px] text-white">
                <Move className="w-3 h-3" />
                Drag to adjust
              </div>
            </div>

            <div className="flex items-center gap-3">
              <ZoomOut className="w-4 h-4 text-muted-foreground shrink-0" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
              <ZoomIn className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="w-12 text-right text-xs font-mono text-muted-foreground">
                {zoom.toFixed(1)}x
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => setCropOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCropAndUpload} disabled={uploading} className="gap-1.5">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {uploading ? "Uploading..." : "Crop & Save Poster"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
