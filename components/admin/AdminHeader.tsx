"use client"

import { useState, useEffect, useRef } from "react"
import { signOut, useSession } from "next-auth/react"
import { Bell, User, ChevronDown, Settings, LogOut, Loader2, Check, Menu } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useAdminLayout } from "@/components/admin/AdminLayoutContext"

interface AdminHeaderProps {
  title: string
  subtitle?: string
  action?: React.ReactNode
}

interface Notification {
  id: string
  type: string
  message: string
  time: string
  unread: boolean
  data?: any
}

export default function AdminHeader({ title, subtitle, action }: AdminHeaderProps) {
  const { openMobileSidebar, setHasPageHeader } = useAdminLayout()
  const { data: session } = useSession()
  const router = useRouter()

  useEffect(() => {
    setHasPageHeader?.(true)
    return () => setHasPageHeader?.(false)
  }, [setHasPageHeader])

  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loadingNotifications, setLoadingNotifications] = useState(false)
  const notificationRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  const fetchNotifications = async (silent = false) => {
    try {
      if (!silent) setLoadingNotifications(true)
      const res = await fetch("/api/admin/notifications")
      const data = await res.json()
      if (data.success) {
        setNotifications(data.notifications || [])
        setUnreadCount(data.unreadCount || 0)
      }
    } catch (error) {
      console.error("Error fetching notifications:", error)
    } finally {
      if (!silent) setLoadingNotifications(false)
    }
  }

  useEffect(() => {
    if (session?.user) {
      fetchNotifications()
      const interval = setInterval(() => fetchNotifications(true), 30000)
      return () => clearInterval(interval)
    }
  }, [session])

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowNotifications(false)
        setShowUserMenu(false)
      }
    }

    if (showNotifications || showUserMenu) {
      document.addEventListener("pointerdown", handlePointerDown)
      document.addEventListener("keydown", handleKeyDown)
      return () => {
        document.removeEventListener("pointerdown", handlePointerDown)
        document.removeEventListener("keydown", handleKeyDown)
      }
    }
  }, [showNotifications, showUserMenu])

  const formatTime = (timeString: string) => {
    const time = new Date(timeString)
    const now = new Date()
    const diff = now.getTime() - time.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)

    if (minutes < 1) return "Just now"
    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 7) return `${days}d ago`
    return time.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
  }

  const markAsRead = async (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, unread: false } : n))
    )
    setUnreadCount((prev) => Math.max(0, prev - 1))

    try {
      await fetch("/api/admin/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      })
    } catch (error) {
      console.error("Error marking notification as read:", error)
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, unread: true } : n))
      )
      setUnreadCount((prev) => prev + 1)
    }
  }

  const handleNotificationClick = (notification: Notification) => {
    if (notification.unread) {
      void markAsRead(notification.id)
    }
    setShowNotifications(false)
    if (notification.type === "application") {
      router.push("/admin/applications")
    } else if (notification.type === "event") {
      router.push("/admin/events")
    }
  }

  const markAllAsRead = async () => {
    const unreadNotifications = notifications.filter((n) => n.unread)
    if (unreadNotifications.length === 0) return

    const updatedNotifications = notifications.map((n) => ({ ...n, unread: false }))
    setNotifications(updatedNotifications)
    const previousUnreadCount = unreadCount
    setUnreadCount(0)

    try {
      await fetch("/api/admin/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: unreadNotifications.map((n) => n.id) }),
      })
    } catch (error) {
      console.error("Error marking all notifications as read:", error)
      setNotifications(notifications)
      setUnreadCount(previousUnreadCount)
    }
  }

  const handleLogout = async () => {
    await signOut({ callbackUrl: "/login" })
  }

  const userPhoto = (session?.user as any)?.image || (session?.user as any)?.photo

  return (
    <header
      className="bg-white px-3 sm:px-6 py-3.5 sticky top-0 z-40"
      style={{
        borderBottom: "1px solid #e8edf5",
        boxShadow: "0 1px 4px rgba(15,31,61,0.05)",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        {/* ── Left: Hamburger (mobile) + Title ── */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Hamburger — visible only on mobile (below md), reads openMobileSidebar from context */}
          <button
            id="admin-mobile-menu-btn"
            onClick={openMobileSidebar}
            className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-150 hover:bg-slate-100 active:scale-95"
            style={{ color: "#0f1f3d" }}
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Page title — always visible */}
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-bold leading-tight truncate" style={{ color: "#0f1f3d" }}>
              {title}
            </h1>
            {subtitle && (
              <p className="text-[11px] sm:text-sm mt-0.5 truncate" style={{ color: "#64748b" }}>
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* ── Right Controls ── */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {action && (
            <div className="flex items-center mr-0.5 sm:mr-1">
              {action}
            </div>
          )}

          {/* Notifications */}
          <div className="relative" ref={notificationRef}>
            <button
              type="button"
              id="admin-notifications-btn"
              onClick={() => {
                const next = !showNotifications
                setShowNotifications(next)
                setShowUserMenu(false)
                if (next) void fetchNotifications(notifications.length > 0)
              }}
              className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 ease-out active:scale-95 ${
                showNotifications
                  ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              }`}
              aria-label="Toggle notifications"
              aria-expanded={showNotifications}
              aria-haspopup="true"
            >
              <Bell className={`w-[18px] h-[18px] transition-transform duration-200 ${showNotifications ? "scale-105" : ""}`} />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-white shadow-xs"
                  style={{ background: "#dc2626" }}
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <div
              aria-hidden={!showNotifications}
              className={`fixed inset-x-3 top-[66px] sm:inset-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-[360px] bg-white rounded-2xl overflow-hidden z-50 origin-top sm:origin-top-right transition-all duration-200 ease-out ${
                showNotifications
                  ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
                  : "opacity-0 -translate-y-1.5 scale-95 pointer-events-none"
              }`}
              style={{
                border: "1px solid #e8edf5",
                boxShadow: "0 12px 36px rgba(15,31,61,0.14), 0 2px 8px rgba(15,31,61,0.06)",
              }}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#0f1f3d]">Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold text-white bg-[#1e40af]">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {loadingNotifications && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
                  {notifications.some(n => n.unread) && (
                    <button
                      type="button"
                      onClick={markAllAsRead}
                      className="text-[11px] font-medium px-2 py-1 rounded-lg transition-colors text-[#1e40af] hover:bg-blue-50"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>

              {/* List */}
              <div className="overflow-y-auto scroll-smooth overscroll-contain divide-y divide-slate-100" style={{ maxHeight: "min(340px, 60dvh)" }}>
                {notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 px-4">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3 bg-slate-100">
                      <Bell className="w-5 h-5 text-slate-400" />
                    </div>
                    <p className="text-sm font-medium text-slate-500">All caught up!</p>
                    <p className="text-xs mt-0.5 text-slate-400">No new notifications</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <button
                      type="button"
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className={`w-full text-left flex items-start gap-3 px-4 py-3.5 transition-colors duration-150 ${
                        notification.unread
                          ? "bg-blue-50/60 hover:bg-blue-50"
                          : "bg-transparent hover:bg-slate-50"
                      }`}
                    >
                      <div
                        className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 transition-colors ${
                          notification.unread ? "bg-[#1e40af]" : "bg-slate-200"
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm leading-snug text-slate-800">{notification.message}</p>
                        <p className="text-[11px] mt-1 text-slate-400">{formatTime(notification.time)}</p>
                      </div>
                      {notification.unread && (
                        <Check className="w-3.5 h-3.5 flex-shrink-0 mt-1 text-slate-400" />
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* User Menu */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              id="admin-user-menu-btn"
              onClick={() => {
                setShowUserMenu(!showUserMenu)
                setShowNotifications(false)
              }}
              aria-expanded={showUserMenu}
              aria-haspopup="true"
              className={`flex items-center gap-2 sm:gap-2.5 p-1 sm:pl-2 sm:pr-3 sm:py-1.5 rounded-xl transition-all duration-200 active:scale-95 ${
                showUserMenu ? "bg-slate-100" : "hover:bg-slate-100"
              }`}
            >
              {userPhoto ? (
                <img
                  src={userPhoto}
                  alt={session?.user?.name || "Profile"}
                  className="w-8 h-8 rounded-lg object-cover"
                  style={{ boxShadow: "0 0 0 2px #dbeafe" }}
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none" }}
                />
              ) : (
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: "linear-gradient(135deg, #1e40af, #3b82f6)" }}
                >
                  <User className="w-4 h-4 text-white" />
                </div>
              )}
              <span className="text-sm font-semibold max-w-[120px] truncate hidden sm:block" style={{ color: "#0f1f3d" }}>
                {session?.user?.name || session?.user?.email || "Admin"}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 hidden sm:block ${showUserMenu ? "rotate-180" : ""}`}
                style={{ color: "#94a3b8" }}
              />
            </button>

            <div
              aria-hidden={!showUserMenu}
              className={`absolute right-0 mt-2 bg-white rounded-2xl overflow-hidden z-50 origin-top-right transition-all duration-200 ease-out ${
                showUserMenu
                  ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
                  : "opacity-0 -translate-y-1.5 scale-95 pointer-events-none"
              }`}
              style={{
                width: "min(220px, calc(100vw - 1.5rem))",
                border: "1px solid #e8edf5",
                boxShadow: "0 12px 36px rgba(15,31,61,0.14), 0 2px 8px rgba(15,31,61,0.06)",
              }}
            >
                {/* User info */}
                <div className="px-4 py-3.5" style={{ borderBottom: "1px solid #f0f4f8" }}>
                  <p className="text-sm font-semibold truncate" style={{ color: "#0f1f3d" }}>
                    {session?.user?.name || "Admin User"}
                  </p>
                  <p className="text-[11px] truncate mt-0.5" style={{ color: "#94a3b8" }}>
                    {session?.user?.email || ""}
                  </p>
                </div>

                <div className="p-1.5">
                  <Link href="/admin/profile" onClick={() => setShowUserMenu(false)}>
                    <button className="flex items-center w-full gap-2.5 px-3 py-2.5 text-sm rounded-xl transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]" style={{ color: "#334155" }}>
                      <User className="w-4 h-4 flex-shrink-0" style={{ color: "#64748b" }} />
                      Profile
                    </button>
                  </Link>
                  <Link href="/admin/social-links" onClick={() => setShowUserMenu(false)}>
                    <button className="flex items-center w-full gap-2.5 px-3 py-2.5 text-sm rounded-xl transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]" style={{ color: "#334155" }}>
                      <Settings className="w-4 h-4 flex-shrink-0" style={{ color: "#64748b" }} />
                      Settings
                    </button>
                  </Link>
                </div>

                <div className="p-1.5" style={{ borderTop: "1px solid #f0f4f8" }}>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center w-full gap-2.5 px-3 py-2.5 text-sm rounded-xl transition-all duration-150 hover:bg-red-50 active:scale-[0.98]"
                    style={{ color: "#dc2626" }}
                  >
                    <LogOut className="w-4 h-4 flex-shrink-0" />
                    Sign out
                  </button>
                </div>
              </div>
          </div>
        </div>
      </div>
    </header>
  )
}
