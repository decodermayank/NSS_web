"use client"

import { ReactNode, useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { useSession } from "next-auth/react"
import ProtectedRoute from "@/components/auth/ProtectedRoute"
import AdminHeader from "@/components/admin/AdminHeader"
import { useToast } from "@/hooks/use-toast"
import {
  FolderKanban,
  Plus,
  Edit,
  Trash2,
  Users,
  TrendingUp,
  Calendar,
  MapPin,
  Loader2,
  X,
  Save,
  Search,
  Download,
  UserCheck,
  Tag,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"

interface Project {
  volunteerCount: ReactNode
  _id: string
  title: string
  description: string
  location?: string
  startDate?: string
  endDate?: string
  coordinator?: string
  maxVolunteers?: number
  currentVolunteers: number
  actualVolunteerCount?: number
  status: string
  category?: string
}

interface Volunteer {
  _id: string
  name: string
  email: string
  selectedAt: string
}

interface Analytics {
  totalProjects: number
  totalVolunteers: number
  mostPopularProject: Project | null
}

const emptyForm = {
  title: "",
  description: "",
  location: "",
  startDate: "",
  endDate: "",
  coordinator: "",
  maxVolunteers: "",
  status: "active",
  category: "",
}

export default function ProjectManagementPage() {
  const { toast } = useToast()
  const [projects, setProjects] = useState<Project[]>([])
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [projectVolunteers, setProjectVolunteers] = useState<Volunteer[]>([])
  const [volunteersLoading, setVolunteersLoading] = useState(false)
  const [volunteerSearch, setVolunteerSearch] = useState("")
  const [removingVolunteerId, setRemovingVolunteerId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "upcoming" | "completed">("all")
  const { data: session } = useSession()
  const isSuperAdmin = (session?.user as any)?.role === "admin"
  const [formData, setFormData] = useState(emptyForm)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalProjects, setTotalProjects] = useState(0)
  const projectsPerPage = 10

  useEffect(() => {
    fetchProjects(currentPage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage])

  const fetchProjects = async (page = currentPage) => {
    try {
      const res = await fetch(`/api/admin/projects?page=${page}&limit=${projectsPerPage}`)
      const data = await res.json()
      if (data.success) {
        setProjects(data.projects || [])
        setAnalytics(data.analytics || null)
        const computedPages = Math.max(1, data.pagination?.pages || 1)
        setTotalPages(computedPages)
        setTotalProjects(data.pagination?.total || data.projects?.length || 0)
        if (page > computedPages && computedPages > 0) {
          setCurrentPage(computedPages)
        }
      }
    } catch (error) {
      console.error("Error fetching projects:", error)
      toast({
        title: "Failed to load projects",
        description: "Please refresh the page and try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return projects.filter((p) => {
      const matchesStatus = statusFilter === "all" || p.status === statusFilter
      if (!matchesStatus) return false
      if (!q) return true
      return (
        p.title?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.location?.toLowerCase().includes(q) ||
        p.coordinator?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      )
    })
  }, [projects, searchQuery, statusFilter])

  const filteredModalVolunteers = useMemo(() => {
    const q = volunteerSearch.trim().toLowerCase()
    if (!q) return projectVolunteers
    return projectVolunteers.filter(
      (v) => v.name?.toLowerCase().includes(q) || v.email?.toLowerCase().includes(q)
    )
  }, [projectVolunteers, volunteerSearch])

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return
    setCurrentPage(page)
  }

  const fetchProjectVolunteers = async (project: Project) => {
    try {
      setSelectedProject(project)
      setVolunteerSearch("")
      setVolunteersLoading(true)
      const res = await fetch(`/api/admin/projects?id=${project._id}`)
      const data = await res.json()
      if (data.success && data.project) {
        setProjectVolunteers(data.project.volunteers || [])
        setSelectedProject(data.project)
      }
    } catch (error) {
      console.error("Error fetching volunteers:", error)
      toast({ title: "Error", description: "Failed to load project volunteers", variant: "destructive" })
    } finally {
      setVolunteersLoading(false)
    }
  }

  const handleRemoveVolunteer = async (volunteerId: string) => {
    if (!selectedProject) return
    if (!confirm("Remove this volunteer from the project? They will be able to select another project afterwards.")) {
      return
    }

    try {
      setRemovingVolunteerId(volunteerId)
      const res = await fetch("/api/admin/project-volunteers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove",
          projectId: selectedProject._id,
          volunteerId,
        }),
      })
      const data = await res.json()
      if (!data.success) {
        toast({ title: "Failed", description: data.message || "Failed to remove volunteer", variant: "destructive" })
      } else {
        toast({ title: "Volunteer removed", description: "Volunteer can now choose another project." })
        await fetchProjectVolunteers(selectedProject)
        await fetchProjects(currentPage)
      }
    } catch (error) {
      console.error("Error removing volunteer:", error)
      toast({ title: "Error", description: "Failed to remove volunteer", variant: "destructive" })
    } finally {
      setRemovingVolunteerId(null)
    }
  }

  const handleExportVolunteersCsv = () => {
    if (!selectedProject || projectVolunteers.length === 0) return
    const header = ["Name", "Email", "Joined Date"]
    const rows = projectVolunteers.map((v) => [
      `"${(v.name || "").replace(/"/g, '""')}"`,
      `"${(v.email || "").replace(/"/g, '""')}"`,
      `"${new Date(v.selectedAt).toLocaleDateString("en-IN")}"`,
    ])
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `${selectedProject.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-volunteers.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast({ title: "Exported CSV", description: `${projectVolunteers.length} volunteer records downloaded.` })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const method = editingProject ? "PATCH" : "POST"
      const body = editingProject
        ? { id: editingProject._id, ...formData }
        : formData

      const res = await fetch("/api/admin/projects", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      const data = await res.json()
      if (data.success) {
        setShowModal(false)
        setEditingProject(null)
        setFormData(emptyForm)
        toast({
          title: editingProject ? "Project updated" : "Project created",
          description: `"${formData.title}" has been saved.`,
        })
        fetchProjects(currentPage)
      } else {
        toast({ title: "Error", description: data.message || "Failed to save project", variant: "destructive" })
      }
    } catch (error) {
      console.error("Error saving project:", error)
      toast({ title: "Error", description: "Failed to save project", variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = (project: Project) => {
    setEditingProject(project)
    setFormData({
      title: project.title,
      description: project.description,
      location: project.location || "",
      startDate: project.startDate ? project.startDate.split("T")[0] : "",
      endDate: project.endDate ? project.endDate.split("T")[0] : "",
      coordinator: project.coordinator || "",
      maxVolunteers: project.maxVolunteers?.toString() || "",
      status: project.status,
      category: project.category || "",
    })
    setShowModal(true)
  }

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return

    try {
      const res = await fetch(`/api/admin/projects?id=${id}`, {
        method: "DELETE",
      })

      const data = await res.json()
      if (data.success) {
        toast({ title: "Project deleted", description: `"${title}" has been removed.` })
        fetchProjects(currentPage)
      } else {
        toast({ title: "Error", description: data.message || "Failed to delete project", variant: "destructive" })
      }
    } catch (error) {
      console.error("Error deleting project:", error)
      toast({ title: "Error", description: "Failed to delete project", variant: "destructive" })
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Active
          </span>
        )
      case "upcoming":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
            Upcoming
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            Completed
          </span>
        )
    }
  }

  const renderCapacity = (project: Project) => {
    const count = project.actualVolunteerCount ?? project.currentVolunteers ?? 0
    const max = project.maxVolunteers
    const pct = max && max > 0 ? Math.min(100, Math.round((count / max) * 100)) : 0
    const barColor =
      pct >= 95 ? "bg-rose-500" : pct >= 75 ? "bg-amber-500" : "bg-blue-600"

    return (
      <button
        onClick={() => fetchProjectVolunteers(project)}
        className="group/cap text-left inline-flex flex-col gap-1.5 min-w-[110px]"
        title="View enrolled volunteers"
      >
        <div className="flex items-center gap-1.5 text-sm font-semibold text-primary group-hover/cap:underline">
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>
            {count} / {max || "∞"}
          </span>
        </div>
        {max && max > 0 ? (
          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        ) : null}
      </button>
    )
  }

  return (
    <ProtectedRoute requiredRole="sub-admin" requiredPermission="projects.view">
      <AdminHeader
        title="Projects"
        subtitle="Manage NSS projects and track volunteer participation"
        action={
          <button
            onClick={() => {
              setEditingProject(null)
              setFormData(emptyForm)
              setShowModal(true)
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-primary-foreground text-xs sm:text-sm font-semibold rounded-xl hover:bg-primary/90 transition-all shadow-xs active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Project</span>
            <span className="sm:hidden">Add</span>
          </button>
        }
      />

      <div className="p-3 sm:p-5 md:p-6 space-y-4 sm:space-y-6 admin-fade-in">
        {/* Analytics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5">
          <div className="admin-stat-card group">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Total Projects
                </p>
                {loading ? (
                  <div className="h-8 w-14 bg-slate-200/70 animate-pulse rounded-md" />
                ) : (
                  <p className="text-xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">
                    {analytics?.totalProjects ?? totalProjects}
                  </p>
                )}
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                <FolderKanban className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
          </div>

          <div className="admin-stat-card group">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Total Volunteers
                </p>
                {loading ? (
                  <div className="h-8 w-16 bg-slate-200/70 animate-pulse rounded-md" />
                ) : (
                  <p className="text-xl sm:text-3xl font-bold text-[#0f1f3d] leading-none">
                    {analytics?.totalVolunteers ?? 0}
                  </p>
                )}
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                <Users className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
          </div>

          <div
            onClick={() => analytics?.mostPopularProject && fetchProjectVolunteers(analytics.mostPopularProject)}
            className={`admin-stat-card group col-span-2 sm:col-span-1 ${analytics?.mostPopularProject ? "cursor-pointer" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Most Popular Project
                </p>
                {loading ? (
                  <div className="h-7 w-40 bg-slate-200/70 animate-pulse rounded-md" />
                ) : analytics?.mostPopularProject ? (
                  <>
                    <p className="text-sm sm:text-base font-bold text-[#0f1f3d] truncate">
                      {analytics.mostPopularProject.title}
                    </p>
                    <p className="text-xs font-medium text-primary mt-1">
                      {analytics.mostPopularProject.volunteerCount} volunteers enrolled
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No enrollments yet</p>
                )}
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between bg-card border border-border rounded-2xl p-2.5 sm:p-3 shadow-xs">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects by title, location, coordinator, category..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm border border-border rounded-xl bg-background focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {(
              [
                { id: "all", label: "All" },
                { id: "active", label: "Active" },
                { id: "upcoming", label: "Upcoming" },
                { id: "completed", label: "Completed" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
                  statusFilter === tab.id
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                    : "bg-muted/40 hover:bg-muted text-muted-foreground border border-border"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Projects List */}
        {loading ? (
          <div className="admin-card space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-3 border-b border-border/60 last:border-0">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-56 bg-slate-200/70 animate-pulse rounded" />
                  <div className="h-3 w-80 bg-slate-100 animate-pulse rounded" />
                </div>
                <div className="h-6 w-20 bg-slate-200/70 animate-pulse rounded-full" />
              </div>
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="admin-card py-14 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <FolderKanban className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold text-foreground mb-1">No Projects Found</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {searchQuery || statusFilter !== "all"
                ? "Try clearing your search or switching the status filter."
                : "Create your first NSS project to start assigning volunteers."}
            </p>
          </div>
        ) : (
          <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-xs">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Project</th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Volunteers</th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</th>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Location</th>
                    <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredProjects.map((project) => (
                    <tr key={project._id} className="hover:bg-muted/25 transition-colors">
                      <td className="px-6 py-4 max-w-md">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-foreground">{project.title}</p>
                            {project.category && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                                <Tag className="w-3 h-3" />
                                {project.category}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-muted-foreground line-clamp-1">{project.description}</p>
                          {project.coordinator && (
                            <p className="text-[11px] text-slate-500 flex items-center gap-1">
                              <UserCheck className="w-3 h-3" />
                              Coordinator: {project.coordinator}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">{renderCapacity(project)}</td>
                      <td className="px-6 py-4 whitespace-nowrap">{getStatusBadge(project.status)}</td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="line-clamp-2 max-w-[180px]">{project.location || "N/A"}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => fetchProjectVolunteers(project)}
                            className="p-2 text-slate-600 hover:text-primary hover:bg-primary/10 rounded-xl transition-colors"
                            title="View Volunteers"
                          >
                            <Users className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(project)}
                            className="p-2 text-primary hover:bg-primary/10 rounded-xl transition-colors"
                            title="Edit Project"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(project._id, project.title)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                            title="Delete Project"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-border/70">
              {filteredProjects.map((project) => (
                <div key={project._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground text-sm leading-snug">{project.title}</p>
                      {project.category && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 mt-1 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                          <Tag className="w-3 h-3" />
                          {project.category}
                        </span>
                      )}
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{project.description}</p>
                      {project.coordinator && (
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
                          <UserCheck className="w-3 h-3 shrink-0" />
                          <span className="truncate">{project.coordinator}</span>
                        </p>
                      )}
                    </div>
                    <div className="shrink-0">{getStatusBadge(project.status)}</div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    {renderCapacity(project)}
                    <div className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[160px]">{project.location || "N/A"}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/50">
                    <button
                      onClick={() => fetchProjectVolunteers(project)}
                      className="px-2.5 py-1.5 text-xs font-medium border border-border rounded-lg hover:bg-muted inline-flex items-center gap-1"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Volunteers
                    </button>
                    <button
                      onClick={() => handleEdit(project)}
                      className="px-2.5 py-1.5 text-xs font-medium text-primary border border-primary/20 bg-primary/5 rounded-lg inline-flex items-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(project._id, project.title)}
                      className="p-1.5 text-red-500 border border-red-200 rounded-lg hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalProjects > 0 && (
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-6 py-3.5 border-t border-border bg-muted/30">
                <div className="text-xs sm:text-sm text-muted-foreground">
                  Showing {(currentPage - 1) * projectsPerPage + 1}–
                  {Math.min(currentPage * projectsPerPage, totalProjects)} of {totalProjects} projects
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border text-xs sm:text-sm font-medium bg-background hover:bg-muted disabled:opacity-50 transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Prev
                  </button>
                  <span className="text-xs sm:text-sm font-medium text-muted-foreground px-1">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages || totalPages === 0}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border text-xs sm:text-sm font-medium bg-background hover:bg-muted disabled:opacity-50 transition-colors"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Add/Edit Modal */}
        {showModal &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[100] p-3 sm:p-4"
              onClick={(e) => {
                if (e.target === e.currentTarget && !submitting) {
                  setShowModal(false)
                  setEditingProject(null)
                }
              }}
            >
              <div className="bg-card rounded-2xl border border-border p-4 sm:p-6 max-w-2xl w-full max-h-[90dvh] flex flex-col shadow-2xl smooth-modal">
                <div className="flex items-center justify-between pb-3 sm:pb-4 mb-4 border-b border-border shrink-0">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-foreground">
                      {editingProject ? "Edit Project" : "Add New Project"}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure project details, capacity, and volunteer status
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false)
                      setEditingProject(null)
                    }}
                    className="p-2 hover:bg-muted rounded-xl transition-colors shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto flex-1 min-h-0 pr-1">
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Title *</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Adarsh Village (Unnat Bharat Abhiyan)"
                    className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Description *</label>
                  <textarea
                    required
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    placeholder="Describe the project goals and volunteer responsibilities..."
                    className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Location</label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="e.g. GBU Campus"
                      className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Category</label>
                    <input
                      type="text"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      placeholder="e.g. Environment, Education"
                      className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Start Date</label>
                    <input
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">End Date</label>
                    <input
                      type="date"
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Coordinator</label>
                    <input
                      type="text"
                      value={formData.coordinator}
                      onChange={(e) => setFormData({ ...formData, coordinator: e.target.value })}
                      placeholder="Coordinator name"
                      className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Max Volunteers</label>
                    <input
                      type="number"
                      min="1"
                      value={formData.maxVolunteers}
                      onChange={(e) => setFormData({ ...formData, maxVolunteers: e.target.value })}
                      placeholder="Leave blank for unlimited"
                      className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-medium text-foreground mb-1.5">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false)
                      setEditingProject(null)
                    }}
                    className="w-full sm:w-auto px-4 py-2 text-sm font-medium border border-border rounded-xl hover:bg-muted transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {submitting ? "Saving..." : "Save Project"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

        {/* Volunteers Modal */}
        {selectedProject &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[100] p-3 sm:p-4"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setSelectedProject(null)
                  setProjectVolunteers([])
                }
              }}
            >
              <div className="bg-card rounded-2xl border border-border p-4 sm:p-6 max-w-2xl w-full max-h-[90dvh] flex flex-col shadow-2xl smooth-modal">
                <div className="flex items-start justify-between gap-2 sm:gap-3 pb-3 sm:pb-4 mb-3 sm:mb-4 border-b border-border shrink-0">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base sm:text-xl font-bold text-foreground truncate">{selectedProject.title}</h2>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      Enrolled Volunteers ({projectVolunteers.length}
                      {selectedProject.maxVolunteers ? ` / ${selectedProject.maxVolunteers}` : ""})
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {projectVolunteers.length > 0 && (
                      <button
                        onClick={handleExportVolunteersCsv}
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-xl border border-border hover:bg-muted transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setSelectedProject(null)
                        setProjectVolunteers([])
                      }}
                      className="p-2 hover:bg-muted rounded-xl transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {projectVolunteers.length > 0 && (
                  <div className="relative mb-3 shrink-0">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={volunteerSearch}
                      onChange={(e) => setVolunteerSearch(e.target.value)}
                      placeholder="Filter volunteers by name or email..."
                      className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm border border-border rounded-xl bg-background outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
                  {volunteersLoading ? (
                    <div className="py-12 text-center">
                      <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground">Loading volunteers...</p>
                    </div>
                  ) : filteredModalVolunteers.length === 0 ? (
                    <div className="py-10 text-center text-muted-foreground text-sm">
                      {projectVolunteers.length === 0
                        ? "No volunteers enrolled in this project yet."
                        : "No volunteers match your search."}
                    </div>
                  ) : (
                    filteredModalVolunteers.map((volunteer) => (
                      <div
                        key={volunteer._id}
                        className="flex items-center justify-between gap-2.5 sm:gap-3 p-3 sm:p-3.5 bg-muted/40 border border-border/60 rounded-xl"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-primary/10 text-primary font-bold text-xs sm:text-sm flex items-center justify-center shrink-0">
                            {volunteer.name?.charAt(0)?.toUpperCase() || "V"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-xs sm:text-sm text-foreground truncate">{volunteer.name}</p>
                            <p className="text-[11px] sm:text-xs text-muted-foreground truncate">{volunteer.email}</p>
                            <p className="text-[11px] text-muted-foreground sm:hidden mt-0.5">
                              Joined {new Date(volunteer.selectedAt).toLocaleDateString("en-IN")}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <p className="text-xs text-muted-foreground hidden sm:block whitespace-nowrap">
                            Joined {new Date(volunteer.selectedAt).toLocaleDateString("en-IN")}
                          </p>
                          {isSuperAdmin && (
                            <button
                              onClick={() => handleRemoveVolunteer(volunteer._id)}
                              className="px-2.5 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
                              disabled={removingVolunteerId === volunteer._id}
                            >
                              {removingVolunteerId === volunteer._id ? "Removing..." : "Remove"}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    </ProtectedRoute>
  )
}
