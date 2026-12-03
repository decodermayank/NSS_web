"use client"

import { useParams } from "next/navigation"
import VolunteerVerificationView from "@/components/qr/VolunteerVerificationView"

export default function QRVerificationPage() {
  const params = useParams()
  const rawSlug = params.slug
  const segments = Array.isArray(rawSlug)
    ? rawSlug
    : rawSlug
      ? [rawSlug]
      : []

  return <VolunteerVerificationView segments={segments} />
}
