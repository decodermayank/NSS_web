import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"

export const dynamic = "force-dynamic"

const ALLOWED_MAPS_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "g.co",
  "maps.google.com",
  "www.google.com",
  "google.com",
  "maps.google.co.in",
  "www.google.co.in",
  "google.co.in",
])

function extractCoordsFromText(text: string): { lat: number; lng: number } | null {
  const patterns = [
    // Exact pin in Google Maps data parameter: !3d28.427542!4d77.5278779
    /!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    // Viewport center in Google Maps URL: /@28.4275467,77.525303,17z
    /@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/,
    // Query params or static map center: ?q=lat,lng / &ll=lat,lng / center=lat%2Clng
    /[?&](?:q|query|ll|center)=(-?\d{1,3}\.\d+)(?:,|%2C|\s)+(-?\d{1,3}\.\d+)/i,
    // Plain "lat, lng" or "lat lng"
    /(-?\d{1,3}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/,
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match && match[1] && match[2]) {
      const lat = parseFloat(match[1])
      const lng = parseFloat(match[2])
      if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng }
      }
    }
  }
  return null
}

function extractPlaceNameFromMapsUrl(urlStr: string): string | null {
  const match = urlStr.match(/\/maps\/place\/([^/@?]+)/)
  if (!match || !match[1]) return null
  try {
    return decodeURIComponent(match[1].replace(/\+/g, " ")).trim() || null
  } catch {
    return null
  }
}

async function requireAdminSession() {
  const session = (await getServerSession(authOptions)) as any
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
  }
  if (session.user.role !== "admin" && session.user.role !== "sub-admin") {
    return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 })
  }
  return null
}

export async function GET(request: NextRequest) {
  const authError = await requireAdminSession()
  if (authError) return authError

  const { searchParams } = new URL(request.url)
  const q = searchParams.get("q")?.trim()
  const reverseLat = searchParams.get("reverseLat")
  const reverseLon = searchParams.get("reverseLon")

  // Reverse geocoding
  if (reverseLat && reverseLon) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
          reverseLat,
        )}&lon=${encodeURIComponent(reverseLon)}`,
        {
          headers: {
            "User-Agent": "NSS-Portal/1.0 (admin-event-location)",
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(8000),
        },
      )
      if (!res.ok) {
        return NextResponse.json({ success: false, display_name: null })
      }
      const data = await res.json()
      return NextResponse.json({ success: true, display_name: data?.display_name || null })
    } catch {
      return NextResponse.json({ success: false, display_name: null })
    }
  }

  if (!q) {
    return NextResponse.json({ success: false, message: "Query parameter 'q' is required" }, { status: 400 })
  }

  // 1. Try OpenStreetMap Nominatim server-side with required User-Agent
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5&addressdetails=1`,
      {
        headers: {
          "User-Agent": "NSS-Portal/1.0 (admin-event-location)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      },
    )

    if (nomRes.ok) {
      const nomData = await nomRes.json()
      if (Array.isArray(nomData) && nomData.length > 0) {
        return NextResponse.json({ success: true, results: nomData })
      }
    }
  } catch (err) {
    console.warn("Nominatim search failed, falling back to Photon:", err)
  }

  // 2. Fallback to Photon (OpenStreetMap-based geocoder)
  try {
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`,
      {
        headers: {
          "User-Agent": "NSS-Portal/1.0 (admin-event-location)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      },
    )

    if (photonRes.ok) {
      const photonData = await photonRes.json()
      const features = Array.isArray(photonData?.features) ? photonData.features : []
      const results = features
        .filter((f: any) => Array.isArray(f?.geometry?.coordinates) && f.geometry.coordinates.length >= 2)
        .map((f: any, idx: number) => {
          const [lon, lat] = f.geometry.coordinates
          const p = f.properties || {}
          const parts = [p.name, p.street, p.city || p.town || p.village, p.state, p.country].filter(Boolean)
          return {
            place_id: p.osm_id || idx + 1,
            name: p.name || parts[0] || q,
            display_name: parts.join(", ") || q,
            lat: String(lat),
            lon: String(lon),
          }
        })

      return NextResponse.json({ success: true, results })
    }
  } catch (err) {
    console.error("Photon search failed:", err)
  }

  return NextResponse.json({ success: false, results: [], message: "Location search service unavailable" }, { status: 502 })
}

export async function POST(request: NextRequest) {
  const authError = await requireAdminSession()
  if (authError) return authError

  try {
    const body = await request.json()
    const rawInput = typeof body?.input === "string" ? body.input.trim() : ""

    if (!rawInput) {
      return NextResponse.json({ success: false, message: "Please provide a link or coordinates" }, { status: 400 })
    }

    // First check if coordinates are already directly in the input
    const direct = extractCoordsFromText(rawInput)
    if (direct) {
      return NextResponse.json({
        success: true,
        lat: direct.lat,
        lng: direct.lng,
        placeName: extractPlaceNameFromMapsUrl(rawInput),
      })
    }

    // Validate URL and restrict to Google Maps hosts to prevent SSRF
    const urlMatch = rawInput.match(/https?:\/\/[^\s]+/i)
    if (!urlMatch) {
      return NextResponse.json({ success: false, message: "No valid Google Maps URL or coordinates found" }, { status: 400 })
    }

    let parsedUrl: URL
    try {
      parsedUrl = new URL(urlMatch[0])
    } catch {
      return NextResponse.json({ success: false, message: "Invalid URL format" }, { status: 400 })
    }

    if (!ALLOWED_MAPS_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
      return NextResponse.json(
        { success: false, message: "Only Google Maps links (maps.app.goo.gl, google.com/maps) are supported" },
        { status: 400 },
      )
    }

    const res = await fetch(parsedUrl.toString(), {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(10000),
    })

    const finalUrl = res.url || parsedUrl.toString()
    const placeName = extractPlaceNameFromMapsUrl(finalUrl)

    // Check resolved URL first
    const fromFinalUrl = extractCoordsFromText(finalUrl)
    if (fromFinalUrl) {
      return NextResponse.json({
        success: true,
        lat: fromFinalUrl.lat,
        lng: fromFinalUrl.lng,
        placeName,
        resolvedUrl: finalUrl,
      })
    }

    // Fallback: inspect HTML response for embedded coordinates / og:image center
    const html = await res.text()
    const fromHtml = extractCoordsFromText(html)
    if (fromHtml) {
      return NextResponse.json({
        success: true,
        lat: fromHtml.lat,
        lng: fromHtml.lng,
        placeName,
        resolvedUrl: finalUrl,
      })
    }

    return NextResponse.json(
      { success: false, message: "Could not extract coordinates from this Google Maps link" },
      { status: 404 },
    )
  } catch (err) {
    console.error("Failed to resolve Google Maps link:", err)
    return NextResponse.json(
      { success: false, message: "Failed to resolve Google Maps link" },
      { status: 500 },
    )
  }
}
