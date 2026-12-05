import React from "react"

export type SocialPlatformKey = "facebook" | "instagram" | "twitter" | "x" | "linkedin" | "youtube"

const PLATFORM_ICON_MAP: Record<SocialPlatformKey, { src: string; alt: string }> = {
  facebook: { src: "/uploads/facebook.webp", alt: "Facebook" },
  instagram: { src: "/uploads/Instagram.webp", alt: "Instagram" },
  twitter: { src: "/uploads/x%20twitter.avif", alt: "X (Twitter)" },
  x: { src: "/uploads/x%20twitter.avif", alt: "X (Twitter)" },
  linkedin: { src: "/uploads/Linkedin.webp", alt: "LinkedIn" },
  youtube: { src: "/uploads/Youtube.webp", alt: "YouTube" },
}

export function SocialPlatformIcon({
  platform,
  className = "w-5 h-5",
}: {
  platform: string
  className?: string
}) {
  const key = platform.toLowerCase() as SocialPlatformKey
  const meta = PLATFORM_ICON_MAP[key]
  if (!meta) return null

  return (
    <img
      src={meta.src}
      alt={meta.alt}
      className={`object-cover rounded-md shrink-0 ${className}`}
    />
  )
}
