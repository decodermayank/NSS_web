"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Loader2, FolderKanban, CheckCircle, AlertCircle, ArrowRight, ArrowLeft } from "lucide-react"

interface Project {
  _id: string
  title: string
  description: string
  location?: string
  startDate?: string
  endDate?: string
  coordinator?: string
  maxVolunteers?: number
  currentVolunteers: number
  status: string
  category?: string
}

export default function ProjectsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [selecting, setSelecting] = useState(false)

  useEffect(() => {
    if (status === "loading") return
    const user = session?.user as any
    if (!user) {
      router.replace("/login")
      return
    }
    fetchProjects()
  }, [session, status, router])

  const fetchProjects = async () => {
    try {
      const res = await fetch("/api/volunteer/projects")
      const data = await res.json()
      if (data.success) {
        setProjects(data.projects || [])
        setSelectedProject(data.selectedProject)
        if (data.hasSelected && !data.selectedProject) {
          // Already selected but redirect to dashboard
          router.push("/dashboard")
        }
      }
    } catch (error) {
      console.error("Error fetching projects:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectProject = async (projectId: string) => {
    if (selecting) return
    setSelecting(true)
    try {
      const res = await fetch("/api/volunteer/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      })

      const data = await res.json()
      if (data.success) {
        // Redirect to dashboard after selection
        router.push("/dashboard")
      } else {
        alert(data.message || "Failed to select project")
      }
    } catch (error) {
      alert("Error selecting project")
    } finally {
      setSelecting(false)
    }
  }

  if (loading || status === "loading") {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin w-8 h-8 text-primary" />
      </div>
    )
  }

  if (selectedProject) {
    return (
      <div className="p-3 sm:p-5 md:p-6 lg:p-8 max-w-4xl mx-auto space-y-4 sm:space-y-6 animate-in fade-in duration-300">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-all w-fit shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>

        <div className="bg-card rounded-2xl border border-border p-5 sm:p-7 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <FolderKanban className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-foreground">My NSS Project</h1>
                <p className="text-xs text-muted-foreground">Active community service assignment</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 w-fit">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              Enrolled
            </span>
          </div>

          <div className="bg-muted/30 rounded-xl p-4 sm:p-6 border border-border/60 space-y-2">
            <h2 className="text-lg sm:text-xl font-bold text-foreground">{selectedProject.title}</h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {selectedProject.description}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              onClick={() => router.push("/dashboard")}
              className="w-full sm:w-auto px-5 py-2.5 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors text-xs sm:text-sm font-semibold shadow-xs"
            >
              Go to Dashboard
            </button>
            <Link
              href="/dashboard/opportunities"
              className="w-full sm:w-auto px-5 py-2.5 border border-border bg-card hover:bg-muted text-foreground rounded-xl transition-colors text-xs sm:text-sm font-semibold text-center"
            >
              Explore Opportunities
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-3 sm:p-5 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-4 sm:space-y-6 animate-in fade-in duration-300">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-all w-fit shadow-xs"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </Link>

      {/* Header */}
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs">
        <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-foreground flex items-center gap-2.5 sm:gap-3 tracking-tight">
          <FolderKanban className="w-7 h-7 sm:w-8 sm:h-8 text-primary shrink-0" />
          <span>Select NSS Community Project</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1 sm:mt-1.5">
          Choose your long-term NSS service initiative. You can participate in one project at a time.
        </p>
      </div>

      {/* Projects Grid */}
      {projects.length === 0 ? (
        <div className="bg-card rounded-lg border border-border p-8 sm:p-12 text-center">
          <AlertCircle className="w-12 h-12 sm:w-16 sm:h-16 text-muted-foreground mx-auto mb-3 sm:mb-4 opacity-50" />
          <h3 className="text-base sm:text-lg font-semibold text-foreground mb-1 sm:mb-2">No Projects Available</h3>
          <p className="text-xs sm:text-sm text-muted-foreground">There are no active projects at the moment.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {projects.map((project) => (
            <div
              key={project._id}
              className="bg-card rounded-xl border border-border p-4 sm:p-6 hover:shadow-lg transition-shadow flex flex-col justify-between"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-primary to-secondary rounded-lg flex items-center justify-center">
                  <FolderKanban className="w-6 h-6 text-white" />
                </div>
                <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">
                  Active
                </span>
              </div>

              <h3 className="text-xl font-semibold text-foreground mb-2">{project.title}</h3>
              <p className="text-muted-foreground text-sm mb-4 line-clamp-3">{project.description}</p>

              <div className="space-y-2 mb-4 text-sm">
                {project.location && (
                  <div className="text-muted-foreground">
                    <strong>Location:</strong> {project.location}
                  </div>
                )}
                {project.coordinator && (
                  <div className="text-muted-foreground">
                    <strong>Coordinator:</strong> {project.coordinator}
                  </div>
                )}
                {project.maxVolunteers && (
                  <div className="text-muted-foreground">
                    <strong>Volunteers:</strong> {project.currentVolunteers}/{project.maxVolunteers}
                  </div>
                )}
              </div>

              <button
                onClick={() => handleSelectProject(project._id)}
                disabled={selecting || (project.maxVolunteers ? project.currentVolunteers >= project.maxVolunteers : false)}
                className="w-full flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {selecting ? (
                  <>
                    <Loader2 className="animate-spin w-4 h-4 mr-2" />
                    Selecting...
                  </>
                ) : (
                  <>
                    Select Project
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

