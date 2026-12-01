"use client"

import React, { useRef } from "react"
import { CheckCircle2 } from "lucide-react"

interface AadhaarInputProps {
  value: string
  onChange: (value: string) => void
  error?: string
  disabled?: boolean
  className?: string
  idPrefix?: string
}

/**
 * Interactive 4-4-4 grouped Aadhaar input strictly capped at 12 numeric digits.
 */
export default function AadhaarInput({
  value = "",
  onChange,
  error,
  disabled = false,
  className = "",
  idPrefix = "aadhar",
}: AadhaarInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([null, null, null])

  const normalized = (value || "").replace(/\D/g, "").slice(0, 12)
  const segments = [
    normalized.slice(0, 4),
    normalized.slice(4, 8),
    normalized.slice(8, 12),
  ]

  const updateSegments = (nextSegments: string[]) => {
    const combined = nextSegments.join("").replace(/\D/g, "").slice(0, 12)
    onChange(combined)
  }

  const handleSegmentChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, "")

    // If user pasted or typed more than 4 digits into one box, distribute across boxes
    if (digits.length > 4) {
      const prefix = segments.slice(0, index).join("")
      const combined = (prefix + digits).slice(0, 12)
      onChange(combined)
      const targetIndex = Math.min(2, Math.floor(Math.max(0, combined.length - 1) / 4))
      requestAnimationFrame(() => inputRefs.current[targetIndex]?.focus())
      return
    }

    const next = [...segments]
    next[index] = digits
    updateSegments(next)

    if (digits.length === 4 && index < 2) {
      requestAnimationFrame(() => inputRefs.current[index + 1]?.focus())
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !segments[index] && index > 0) {
      e.preventDefault()
      const prevInput = inputRefs.current[index - 1]
      if (prevInput) {
        prevInput.focus()
        const prevVal = segments[index - 1]
        if (prevVal.length > 0) {
          const next = [...segments]
          next[index - 1] = prevVal.slice(0, -1)
          updateSegments(next)
        }
      }
      return
    }

    if (e.key === "ArrowLeft" && index > 0 && e.currentTarget.selectionStart === 0) {
      e.preventDefault()
      inputRefs.current[index - 1]?.focus()
    } else if (
      e.key === "ArrowRight" &&
      index < 2 &&
      e.currentTarget.selectionStart === segments[index].length
    ) {
      e.preventDefault()
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "")
    if (!pasted) return
    e.preventDefault()

    // Full 12-digit paste fills from the first box; partial paste fills from current box
    if (pasted.length >= 12 || index === 0) {
      const full = pasted.slice(0, 12)
      onChange(full)
      const targetIndex = Math.min(2, Math.floor(Math.max(0, full.length - 1) / 4))
      requestAnimationFrame(() => inputRefs.current[targetIndex]?.focus())
    } else {
      const before = segments.slice(0, index).join("")
      const combined = (before + pasted).slice(0, 12)
      onChange(combined)
      const targetIndex = Math.min(2, Math.floor(Math.max(0, combined.length - 1) / 4))
      requestAnimationFrame(() => inputRefs.current[targetIndex]?.focus())
    }
  }

  const isComplete = normalized.length === 12

  return (
    <div className={className}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr auto 1fr",
          alignItems: "center",
          gap: "8px",
          maxWidth: "340px",
          width: "100%",
        }}
      >
        {[0, 1, 2].map((idx) => (
          <React.Fragment key={idx}>
            <input
              ref={(el) => {
                inputRefs.current[idx] = el
              }}
              id={`${idPrefix}-part-${idx + 1}`}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              disabled={disabled}
              aria-label={`Aadhaar digits ${idx * 4 + 1} to ${(idx + 1) * 4}`}
              placeholder="0000"
              value={segments[idx]}
              onChange={(e) => handleSegmentChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={(e) => handlePaste(idx, e)}
              style={{ width: "100%", minWidth: 0 }}
              className={`h-10 sm:h-11 rounded-lg border bg-background px-2 text-center font-mono text-sm sm:text-base tracking-[0.18em] font-semibold text-foreground shadow-xs outline-none transition-all focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                error
                  ? "border-destructive focus:border-destructive focus:ring-destructive/25"
                  : isComplete
                    ? "border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500/20"
                    : "border-input focus:border-primary focus:ring-primary/20"
              }`}
            />
            {idx < 2 && (
              <span className="text-muted-foreground font-bold select-none text-center" aria-hidden="true">
                -
              </span>
            )}
          </React.Fragment>
        ))}
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span
          className={`text-xs font-medium inline-flex items-center gap-1 ${
            isComplete ? "text-emerald-600" : "text-muted-foreground"
          }`}
        >
          {isComplete && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
          {normalized.length}/12 digits
        </span>
      </div>
      {error && <p className="text-sm text-destructive mt-1">{error}</p>}
    </div>
  )
}
