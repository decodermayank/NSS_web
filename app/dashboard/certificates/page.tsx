"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Award, Download, ExternalLink, Loader2 } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface MyCertificate {
  id: string
  certificateNumber: string
  sourceType: string
  title: string
  issuedAt: string
  downloadUrl: string
}

export default function VolunteerCertificatesPage() {
  const [loading, setLoading] = useState(true)
  const [certificates, setCertificates] = useState<MyCertificate[]>([])

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/volunteer/certificates")
        const data = await res.json()
        if (data.success) setCertificates(data.certificates || [])
      } catch {
        // silent
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">My Certificates</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            All certificates issued to your account are listed below for instant download.
          </p>
        </div>
        <Link href="/certificates">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs w-full sm:w-auto">
            <ExternalLink className="w-3.5 h-3.5" />
            Public Certificate Lookup
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      ) : certificates.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <Award className="w-10 h-10 text-muted-foreground mx-auto opacity-50" />
            <p className="text-sm font-medium text-foreground">No certificates issued yet</p>
            <p className="text-xs text-muted-foreground">
              Participate in NSS events, quizzes, or Monthly Spotlights to earn verified certificates.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 divide-y divide-border">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-muted/20 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="capitalize text-[11px]">
                      {cert.sourceType.replace("_", " ")}
                    </Badge>
                    <span className="text-xs font-mono text-muted-foreground">
                      {cert.certificateNumber}
                    </span>
                  </div>
                  <p className="font-semibold text-sm sm:text-base text-foreground capitalize">
                    {cert.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Issued: {cert.issuedAt ? new Date(cert.issuedAt).toLocaleDateString() : "—"}
                  </p>
                </div>

                <a
                  href={cert.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 w-full sm:w-auto"
                >
                  <Button size="sm" className="w-full sm:w-auto gap-1.5">
                    <Download className="w-4 h-4" />
                    Download PDF
                  </Button>
                </a>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
