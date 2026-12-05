"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { useSession, signOut } from "next-auth/react"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import VolunteerSidebar from "@/components/volunteer/VolunteerSidebar"
import ProtectedRoute from "@/components/auth/ProtectedRoute"
import { Loader2, Menu, LogOut } from "lucide-react"

export default function VolunteerDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { data: session, status } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const [checkingProfile, setCheckingProfile] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const onboardingVerifiedForUserRef = useRef<string | null>(null)

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  // Prevent body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [mobileOpen])

  const userId = (session?.user as any)?.id
  const userRole = (session?.user as any)?.role

  useEffect(() => {
    if (status === "loading") return

    if (status === "unauthenticated" || !userId) {
      setCheckingProfile(false)
      return
    }

    // Allow admins, sub-admins, and profile page to render immediately without mandatory onboarding redirects
    if (pathname === "/dashboard/profile" || userRole === "admin" || userRole === "sub-admin") {
      setCheckingProfile(false)
      return
    }

    // Skip redundant profile/project fetches on tab switches once onboarding is verified for this user
    if (onboardingVerifiedForUserRef.current === userId) {
      setCheckingProfile(false)
      return
    }

    let cancelled = false

    // Check profile completion for other pages
    const checkProfile = async () => {
      try {
        const res = await fetch("/api/volunteer/profile")
        const data = await res.json()
        if (cancelled) return

        if (data.success) {
          if (data.completion && data.completion.percent < 100) {
            router.replace("/dashboard/profile")
            return
          }

          if (data.completion && data.completion.percent === 100) {
            const projectRes = await fetch("/api/volunteer/projects")
            const projectData = await projectRes.json()
            if (cancelled) return

            // If no project selected and not on projects page, redirect to projects
            if (!projectData.selectedProject && pathname !== "/dashboard/projects") {
              router.replace("/dashboard/projects")
              return
            }

            if (projectData.selectedProject) {
              onboardingVerifiedForUserRef.current = userId
            }
          }
        }
      } catch (error) {
        console.error("Error checking profile:", error)
      } finally {
        if (!cancelled) {
          setCheckingProfile(false)
        }
      }
    }

    // Safety timeout - if profile check hangs, force show dashboard after 5s
    const timer = setTimeout(() => {
      if (!cancelled) {
        setCheckingProfile(false)
      }
    }, 5000)

    checkProfile()

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [userId, userRole, status, pathname, router])

  const getVolunteerPageTitle = (path: string) => {
    if (path === "/dashboard") return "Dashboard"
    if (path.startsWith("/dashboard/profile")) return "Complete Profile"
    if (path.startsWith("/dashboard/projects")) return "NSS Projects"
    if (path.startsWith("/dashboard/application")) return "My Application"
    if (path.startsWith("/dashboard/id-card")) return "ID Card"
    if (path.startsWith("/dashboard/events")) return "Events & Activities"
    if (path.startsWith("/dashboard/meetings")) return "Meetings"
    if (path.startsWith("/dashboard/certificates")) return "My Certificates"
    if (path.startsWith("/dashboard/grievances")) return "Grievances"
    if (path.startsWith("/dashboard/reports")) return "Reports & Issues"
    if (path.startsWith("/dashboard/tasks")) return "Tasks"
    if (path.startsWith("/dashboard/opportunities")) return "Explore Opportunities"
    if (path.startsWith("/dashboard/digital-hub")) return "Digital Ambassador Hub"
    if (path.startsWith("/dashboard/portfolio")) return "My NSS Portfolio"
    if (path.startsWith("/dashboard/settings")) return "Settings"
    if (path.startsWith("/dashboard/change-password")) return "Change Password"
    if (path.startsWith("/dashboard/social-posts")) return "Social Media"
    return "Volunteer Portal"
  }

  if (status === "loading" || checkingProfile) {
    console.log("Dashboard Layout Rendering Loader. Status:", status, "CheckingProfile:", checkingProfile);
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <Loader2 className="animate-spin w-8 h-8 text-primary" />
        <p className="text-muted-foreground animate-pulse">Loading Dashboard...</p>
        <div className="text-xs text-muted-foreground/50">
           Status: {status} | Checking: {checkingProfile.toString()}
        </div>
      </div>
    )
  }

  return (
    <ProtectedRoute requiredRole="volunteer">
      <div className="flex h-dvh bg-background overflow-hidden">
        {/* Volunteer Sidebar */}
        <VolunteerSidebar
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
        />

        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          {/* Universal Mobile Header for Volunteers (below lg) */}
          <header className="lg:hidden flex items-center justify-between px-3.5 py-3 bg-card border-b border-border shadow-xs z-30 shrink-0 sticky top-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="w-9 h-9 rounded-xl flex items-center justify-center bg-muted hover:bg-muted/80 text-foreground transition-all duration-150 active:scale-95 shrink-0"
                aria-label="Open volunteer navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <img src="/nssLogo.png" alt="NSS Logo" className="w-7 h-7 object-contain shrink-0" />
                <div className="min-w-0">
                  <span className="font-bold text-sm text-foreground block leading-tight truncate">
                    NSS Volunteer
                  </span>
                  <span className="text-[11px] text-muted-foreground font-medium block leading-tight truncate">
                    {getVolunteerPageTitle(pathname)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/dashboard/profile"
                className="flex items-center gap-1.5 p-1 rounded-lg hover:bg-muted transition-colors"
                title="My Profile"
              >
                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shadow-xs">
                  {session?.user?.name ? session.user.name.charAt(0).toUpperCase() : "V"}
                </div>
              </Link>
              <button
                type="button"
                onClick={() => signOut({ redirect: true, callbackUrl: "/login" })}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </header>

          <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-smooth overscroll-contain">{children}</main>
        </div>
      </div>
    </ProtectedRoute>
  )
}
