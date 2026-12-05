"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/hooks/use-toast"
import {
  AlertTriangle,
  CheckCircle,
  Edit2,
  Info,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Unlock,
  UserCheck,
} from "lucide-react"

export interface SmtpSenderAccount {
  _id: string
  label: string
  provider: "gmail" | "workspace" | "custom"
  host: string
  port: number
  secure: boolean
  email: string
  dailyLimit: number
  sentToday: number
  quotaExhaustedToday?: boolean
  lastResetDate: string
  isActive: boolean
  isPrimary: boolean
  lastVerifiedAt?: string
  lastError?: string
}

export interface SubAdminSummary {
  _id: string
  name: string
  email: string
  designation?: string
  hasSmtpPermission: boolean
}

export interface SmtpConfigState {
  accounts: SmtpSenderAccount[]
  emailSendingMode: "failover" | "rotate" | "primary"
  canManageSmtp: boolean
  isSuperAdmin: boolean
  isUnlocked: boolean
  envFallback: {
    configured: boolean
    host: string
    port: number
    maskedEmail: string
  }
  subAdmins?: SubAdminSummary[]
}

interface SmtpSettingsManagerProps {
  smtpConfig: SmtpConfigState | null
  loadingSmtp: boolean
  onRefresh: () => Promise<void>
}

export default function SmtpSettingsManager({
  smtpConfig,
  loadingSmtp,
  onRefresh,
}: SmtpSettingsManagerProps) {
  const [unlockOpen, setUnlockOpen] = useState(false)
  const [adminPassword, setAdminPassword] = useState("")
  const [verifyingPassword, setVerifyingPassword] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<SmtpSenderAccount | null>(null)
  const [savingAccount, setSavingAccount] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [form, setForm] = useState({
    label: "",
    provider: "gmail" as "gmail" | "workspace" | "custom",
    host: "smtp.gmail.com",
    port: "587",
    secure: false,
    email: "",
    password: "",
    dailyLimit: "500",
    isPrimary: false,
  })

  const canManage = Boolean(smtpConfig?.canManageSmtp)
  const isSuperAdmin = Boolean(smtpConfig?.isSuperAdmin)
  const isUnlocked = Boolean(smtpConfig?.isUnlocked)
  const accounts = smtpConfig?.accounts || []

  const openAddModal = () => {
    setEditingAccount(null)
    setForm({
      label: "",
      provider: "gmail",
      host: "smtp.gmail.com",
      port: "587",
      secure: false,
      email: "",
      password: "",
      dailyLimit: "500",
      isPrimary: accounts.length === 0,
    })
    setEditorOpen(true)
  }

  const openEditModal = (acc: SmtpSenderAccount) => {
    setEditingAccount(acc)
    setForm({
      label: acc.label,
      provider: acc.provider,
      host: acc.host,
      port: String(acc.port),
      secure: acc.secure,
      email: acc.email,
      password: "",
      dailyLimit: String(acc.dailyLimit),
      isPrimary: acc.isPrimary,
    })
    setEditorOpen(true)
  }

  const handleProviderChange = (provider: "gmail" | "workspace" | "custom") => {
    if (provider === "gmail") {
      setForm((prev) => ({
        ...prev,
        provider,
        host: "smtp.gmail.com",
        port: "587",
        secure: false,
        dailyLimit: editingAccount ? prev.dailyLimit : "500",
      }))
    } else if (provider === "workspace") {
      setForm((prev) => ({
        ...prev,
        provider,
        host: "smtp.gmail.com",
        port: "587",
        secure: false,
        dailyLimit: editingAccount ? prev.dailyLimit : "2000",
      }))
    } else {
      setForm((prev) => ({ ...prev, provider }))
    }
  }

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!adminPassword) return
    setVerifyingPassword(true)
    try {
      const res = await fetch("/api/admin/smtp-accounts/verify-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Verification failed")
      }
      toast({
        title: "Security Verification Passed",
        description: "SMTP management unlocked for 10 minutes.",
      })
      setAdminPassword("")
      setUnlockOpen(false)
      await onRefresh()
    } catch (err: any) {
      toast({
        title: "Verification Failed",
        description: err?.message || "Incorrect password",
        variant: "destructive",
      })
    } finally {
      setVerifyingPassword(false)
    }
  }

  const handleLockNow = async () => {
    await fetch("/api/admin/smtp-accounts/verify-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "lock" }),
    })
    toast({ title: "SMTP Settings Locked" })
    await onRefresh()
  }

  const requireUnlockedAction = (): boolean => {
    if (!canManage) {
      toast({
        title: "Permission Denied",
        description: "Only Super Admin or permitted admins can modify SMTP settings.",
        variant: "destructive",
      })
      return false
    }
    if (!isUnlocked) {
      setUnlockOpen(true)
      return false
    }
    return true
  }

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!requireUnlockedAction()) return

    setSavingAccount(true)
    try {
      const method = editingAccount ? "PATCH" : "POST"
      const payload: any = {
        ...(editingAccount ? { id: editingAccount._id } : {}),
        label: form.label.trim(),
        provider: form.provider,
        host: form.host.trim(),
        port: Number.parseInt(form.port, 10) || 587,
        secure: form.secure,
        email: form.email.trim(),
        dailyLimit: Number.parseInt(form.dailyLimit, 10) || 500,
        isPrimary: form.isPrimary,
      }
      if (form.password.trim()) {
        payload.password = form.password.trim()
      }

      const res = await fetch("/api/admin/smtp-accounts", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        if (data.code === "UNLOCK_REQUIRED") {
          setEditorOpen(false)
          setUnlockOpen(true)
        }
        throw new Error(data.message || "Failed to save sender account")
      }

      toast({
        title: editingAccount ? "Sender Updated" : "Sender Verified & Added",
        description: data.message,
      })
      setEditorOpen(false)
      await onRefresh()
    } catch (err: any) {
      toast({
        title: "Could Not Save Sender",
        description: err?.message || "Check your SMTP host, email, and 16-character App Password.",
        variant: "destructive",
      })
    } finally {
      setSavingAccount(false)
    }
  }

  const handlePatchAccount = async (payload: Record<string, any>, successTitle: string) => {
    if (!requireUnlockedAction()) return
    setBusyId(payload.id || payload.userId || payload.action || "global")
    try {
      const res = await fetch("/api/admin/smtp-accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        if (data.code === "UNLOCK_REQUIRED") setUnlockOpen(true)
        throw new Error(data.message || "Update failed")
      }
      toast({ title: successTitle, description: data.message })
      await onRefresh()
    } catch (err: any) {
      toast({ title: "Action Failed", description: err?.message || "Error updating settings", variant: "destructive" })
    } finally {
      setBusyId(null)
    }
  }

  const handleDeleteAccount = async (acc: SmtpSenderAccount) => {
    if (!requireUnlockedAction()) return
    setBusyId(acc._id)
    try {
      const res = await fetch(`/api/admin/smtp-accounts?id=${encodeURIComponent(acc._id)}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        if (data.code === "UNLOCK_REQUIRED") setUnlockOpen(true)
        throw new Error(data.message || "Failed to delete sender")
      }
      toast({ title: "Sender Removed", description: `${acc.email} was removed.` })
      await onRefresh()
    } catch (err: any) {
      toast({ title: "Delete Failed", description: err?.message, variant: "destructive" })
    } finally {
      setBusyId(null)
    }
  }

  const activeSenders = accounts.filter((a) => a.isActive)
  const mode = smtpConfig?.emailSendingMode || "failover"
  const primarySender = activeSenders.find((a) => a.isPrimary) || activeSenders[0]
  const availableSenders = activeSenders.filter((a) => !a.quotaExhaustedToday && a.sentToday < a.dailyLimit)

  const routingOrder: SmtpSenderAccount[] = (() => {
    if (activeSenders.length === 0) return []
    if (mode === "primary") return primarySender ? [primarySender] : []
    if (mode === "rotate") {
      return availableSenders.length > 0
        ? [...availableSenders].sort((a, b) => a.sentToday - b.sentToday)
        : primarySender
          ? [primarySender]
          : []
    }
    // failover
    if (availableSenders.length === 0) return primarySender ? [primarySender] : []
    const primaryAvail = primarySender && availableSenders.some((s) => s._id === primarySender._id)
    const backups = availableSenders
      .filter((s) => !primarySender || s._id !== primarySender._id)
      .sort((a, b) => a.sentToday - b.sentToday)
    return primaryAvail && primarySender ? [primarySender, ...backups] : backups
  })()

  const nextSender = routingOrder[0]

  const totalActiveLimit =
    mode === "rotate" || mode === "failover"
      ? activeSenders.reduce((sum, a) => sum + a.dailyLimit, 0)
      : primarySender?.dailyLimit || 500
  const totalSentToday = activeSenders.reduce((sum, a) => sum + a.sentToday, 0)

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Security Verification Gate Banner */}
      <Card
        className={`border shadow-sm ${
          !canManage
            ? "border-amber-200 bg-amber-50/60"
            : isUnlocked
              ? "border-emerald-200 bg-emerald-50/60"
              : "border-blue-200 bg-blue-50/60"
        }`}
      >
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`p-2 rounded-lg shrink-0 ${
                !canManage
                  ? "bg-amber-100 text-amber-700"
                  : isUnlocked
                    ? "bg-emerald-600 text-white"
                    : "bg-blue-600 text-white"
              }`}
            >
              {!canManage ? (
                <ShieldAlert className="w-4 h-4" />
              ) : isUnlocked ? (
                <Unlock className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-slate-900">
                  {!canManage
                    ? "View-Only Access (Super Admin Restricted)"
                    : isUnlocked
                      ? "SMTP Management Unlocked"
                      : "SMTP Credentials Locked"}
                </h3>
                {isUnlocked && (
                  <Badge className="bg-emerald-600 text-white text-[10px]">Verified (10 min window)</Badge>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {!canManage
                  ? "Only the Super Admin—or a sub-admin explicitly permitted by the Super Admin—can add, edit, or delete Gmail/SMTP sender accounts."
                  : isUnlocked
                    ? "You can now add new Gmail accounts, switch primary/rotation mode, or update App Passwords. Credentials are encrypted at rest."
                    : "For security, re-enter your admin password before adding, editing, or removing Gmail/SMTP sender accounts."}
              </p>
            </div>
          </div>

          {canManage && (
            <div className="flex items-center gap-2 shrink-0">
              {isUnlocked ? (
                <>
                  <Button size="sm" onClick={openAddModal} className="bg-blue-600 hover:bg-blue-700 text-xs">
                    <Plus className="w-3.5 h-3.5 mr-1.5" />
                    Add Gmail / SMTP
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleLockNow} className="text-xs bg-white">
                    <Lock className="w-3.5 h-3.5 mr-1.5" />
                    Lock
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  onClick={() => setUnlockOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-xs"
                >
                  <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                  Unlock to Edit
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sending Mode & Multi-Account Capacity Card */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                <Server className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                Configured Gmail &amp; SMTP Senders
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Add multiple Gmail accounts to increase your daily sending capacity beyond 500 emails/day.
              </CardDescription>
            </div>
            {canManage && (
              <div className="flex items-center gap-2">
                <Label className="text-xs text-slate-600 whitespace-nowrap">Sending Mode:</Label>
                <Select
                  value={mode}
                  disabled={!isUnlocked || busyId !== null}
                  onValueChange={(val) =>
                    handlePatchAccount(
                      { action: "setSendingMode", emailSendingMode: val },
                      "Sending Mode Updated",
                    )
                  }
                >
                  <SelectTrigger className="w-[245px] h-8 text-xs bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="failover">Primary + Auto-Failover (Recommended)</SelectItem>
                    <SelectItem value="rotate">Load-Balanced Rotation (Even Split)</SelectItem>
                    <SelectItem value="primary">Strict Primary Only (No Failover)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 pt-0 space-y-4">
          {accounts.length > 0 && (
            <div className="space-y-2">
              <div className="p-3 rounded-lg bg-slate-50 border flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-slate-600">
                    Next Email Sends From:{" "}
                    <b className="text-blue-700 font-mono">{nextSender?.email || "None active (.env fallback)"}</b>
                  </span>
                  <Badge variant="outline" className="text-[10px] bg-white text-slate-700">
                    {mode === "failover"
                      ? "Primary + Auto-Failover"
                      : mode === "rotate"
                        ? "Load-Balanced Rotation"
                        : "Strict Primary Only"}
                  </Badge>
                </div>
                <span className="text-slate-600">
                  Today&apos;s Combined Usage:{" "}
                  <b className="text-slate-900">
                    {totalSentToday} / {totalActiveLimit}
                  </b>
                </span>
              </div>

              {routingOrder.length > 1 && (
                <div className="px-3 py-2 rounded-lg bg-blue-50/70 border border-blue-200/70 text-[11px] text-blue-900 flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">
                    {mode === "failover" ? "Automatic Failover Order:" : "Active Rotation Pool:"}
                  </span>
                  {routingOrder.map((s, idx) => (
                    <span key={s._id} className="inline-flex items-center gap-1">
                      <Badge variant="outline" className="bg-white text-blue-800 border-blue-200 font-mono text-[10px]">
                        {idx + 1}. {s.email} ({s.sentToday}/{s.dailyLimit})
                      </Badge>
                      {idx < routingOrder.length - 1 && <span className="text-blue-400">&rarr;</span>}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {loadingSmtp ? (
            <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Loading sender accounts...
            </div>
          ) : accounts.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed bg-slate-50/70 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-semibold text-slate-800">
                <Info className="w-4 h-4 text-blue-600" />
                Currently Using Server <code>.env</code> Fallback
              </div>
              <p>
                {smtpConfig?.envFallback?.configured
                  ? `Active fallback sender: ${smtpConfig.envFallback.maskedEmail} (${smtpConfig.envFallback.host}:${smtpConfig.envFallback.port}).`
                  : "No .env fallback is configured."}
              </p>
              <p>
                Add a Gmail account above to manage credentials from this dashboard or enable multi-account rotation.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              {accounts.map((acc) => {
                const pct = Math.min(100, Math.round((acc.sentToday / Math.max(1, acc.dailyLimit)) * 100))
                const isExhausted = Boolean(acc.quotaExhaustedToday) || acc.sentToday >= acc.dailyLimit
                const isNextUp = nextSender?._id === acc._id
                return (
                  <div
                    key={acc._id}
                    className={`p-4 rounded-xl border bg-white space-y-3 ${
                      isNextUp
                        ? "border-blue-400 ring-1 ring-blue-100"
                        : acc.isPrimary
                          ? "border-blue-200"
                          : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-sm text-slate-900 truncate">{acc.label}</span>
                          {acc.isPrimary && (
                            <Badge className="bg-blue-600 text-white text-[10px]">
                              <Star className="w-2.5 h-2.5 mr-1" />
                              Primary
                            </Badge>
                          )}
                          {isNextUp && (
                            <Badge className="bg-indigo-600 text-white text-[10px]">Next Active</Badge>
                          )}
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              isExhausted
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : acc.isActive
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {isExhausted ? "Quota Exhausted" : acc.isActive ? "Active" : "Paused"}
                          </Badge>
                        </div>
                        <p className="text-xs font-mono text-slate-700 mt-1 truncate">{acc.email}</p>
                        <p className="text-[11px] text-slate-500">
                          {acc.host}:{acc.port} ({acc.provider === "workspace" ? "Google Workspace" : acc.provider})
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>Sent Today</span>
                        <span className="font-semibold">
                          {acc.sentToday} / {acc.dailyLimit}
                        </span>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>

                    {acc.lastError && (
                      <div className="p-2 rounded bg-red-50 border border-red-200 text-[11px] text-red-700 flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span className="break-words">{acc.lastError}</span>
                      </div>
                    )}

                    {canManage && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t">
                        {!acc.isPrimary && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            disabled={!isUnlocked || busyId === acc._id}
                            onClick={() =>
                              handlePatchAccount({ id: acc._id, isPrimary: true }, "Primary Sender Updated")
                            }
                          >
                            Set Primary
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px]"
                          disabled={!isUnlocked || busyId === acc._id}
                          onClick={() =>
                            handlePatchAccount(
                              { id: acc._id, isActive: !acc.isActive },
                              acc.isActive ? "Sender Paused" : "Sender Activated",
                            )
                          }
                        >
                          {acc.isActive ? "Pause" : "Activate"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px]"
                          disabled={!isUnlocked || busyId === acc._id}
                          onClick={() => openEditModal(acc)}
                        >
                          <Edit2 className="w-3 h-3 mr-1" />
                          Edit
                        </Button>
                        {(isExhausted || acc.lastError) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] text-amber-700 border-amber-300 hover:bg-amber-50"
                            disabled={!isUnlocked || busyId === acc._id}
                            onClick={() =>
                              handlePatchAccount(
                                { action: "resetQuota", id: acc._id },
                                "Quota Block Cleared",
                              )
                            }
                          >
                            <RefreshCw className="w-3 h-3 mr-1" />
                            Reset Quota
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-[11px] text-red-600 hover:text-red-700 hover:bg-red-50 ml-auto"
                          disabled={!isUnlocked || busyId === acc._id}
                          onClick={() => handleDeleteAccount(acc)}
                        >
                          <Trash2 className="w-3 h-3 mr-1" />
                          Remove
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Super Admin Delegation Control */}
      {isSuperAdmin && (
        <Card className="border shadow-sm">
          <CardHeader className="pb-3 p-4 sm:p-6">
            <CardTitle className="text-sm sm:text-base flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-indigo-600" />
              Super Admin Access Control (Who Can Edit SMTP)
            </CardTitle>
            <CardDescription className="text-xs">
              By default, only you (Super Admin) can manage Gmail/SMTP accounts. You can permit or revoke specific
              sub-admins below.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 pt-0">
            {!smtpConfig?.subAdmins || smtpConfig.subAdmins.length === 0 ? (
              <p className="text-xs text-slate-500">No active sub-admin accounts found.</p>
            ) : (
              <div className="divide-y border rounded-lg">
                {smtpConfig.subAdmins.map((sa) => (
                  <div key={sa._id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 truncate">{sa.name}</p>
                      <p className="text-slate-500 truncate">
                        {sa.email}
                        {sa.designation ? ` • ${sa.designation}` : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={sa.hasSmtpPermission ? "default" : "outline"}
                      className={`h-7 text-xs shrink-0 ${
                        sa.hasSmtpPermission ? "bg-emerald-600 hover:bg-emerald-700" : ""
                      }`}
                      disabled={!isUnlocked || busyId === sa._id}
                      onClick={() =>
                        handlePatchAccount(
                          {
                            action: "toggleSubAdminPermission",
                            userId: sa._id,
                            allow: !sa.hasSmtpPermission,
                          },
                          sa.hasSmtpPermission ? "Permission Revoked" : "Permission Granted",
                        )
                      }
                    >
                      {sa.hasSmtpPermission ? (
                        <>
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Permitted (Click to Revoke)
                        </>
                      ) : (
                        "Allow SMTP Edit"
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Modal 1: Admin Password Verification */}
      <Dialog open={unlockOpen} onOpenChange={setUnlockOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="w-5 h-5 text-blue-600" />
              Security Verification Required
            </DialogTitle>
            <DialogDescription className="text-xs">
              Enter your admin login password to unlock Gmail &amp; SMTP settings for 10 minutes.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleVerifyPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="smtp-admin-password" className="text-xs">
                Your Admin Password
              </Label>
              <Input
                id="smtp-admin-password"
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter your login password"
                required
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUnlockOpen(false)} className="text-xs">
                Cancel
              </Button>
              <Button type="submit" disabled={verifyingPassword || !adminPassword} className="bg-blue-600 text-xs">
                {verifyingPassword ? "Verifying..." : "Verify & Unlock"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Add / Edit Gmail or SMTP Sender */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Mail className="w-5 h-5 text-blue-600" />
              {editingAccount ? "Edit Gmail / SMTP Sender" : "Add Gmail / SMTP Sender"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Credentials are tested live before saving and encrypted at rest.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAccount} className="space-y-3.5 text-xs">
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 space-y-1">
              <p className="font-semibold">Gmail Security Note:</p>
              <p>
                Google requires <b>2-Step Verification</b> and a <b>16-character App Password</b> (from Google Account
                &rarr; Security &rarr; App passwords). Your normal Gmail login password will not work.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Display Label</Label>
                <Input
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="e.g. NSS Primary Gmail"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Provider</Label>
                <Select
                  value={form.provider}
                  onValueChange={(v) => handleProviderChange(v as "gmail" | "workspace" | "custom")}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gmail">Free Gmail (500/day)</SelectItem>
                    <SelectItem value="workspace">Google Workspace (2,000/day)</SelectItem>
                    <SelectItem value="custom">Custom SMTP Server</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Sender Email Address</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="example@gmail.com"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">
                {editingAccount
                  ? "Google App Password / SMTP Password (leave blank to keep existing)"
                  : "16-Character Google App Password (or SMTP Password)"}
              </Label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editingAccount ? "Leave blank to keep current password" : "xxxx xxxx xxxx xxxx"}
                required={!editingAccount}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1 col-span-2">
                <Label className="text-xs">SMTP Host</Label>
                <Input
                  value={form.host}
                  onChange={(e) => setForm({ ...form, host: e.target.value })}
                  disabled={form.provider !== "custom"}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Port</Label>
                <Input
                  type="number"
                  value={form.port}
                  onChange={(e) => setForm({ ...form, port: e.target.value })}
                  disabled={form.provider !== "custom"}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 items-end">
              <div className="space-y-1">
                <Label className="text-xs">Daily Sending Limit</Label>
                <Input
                  type="number"
                  min={1}
                  max={100000}
                  value={form.dailyLimit}
                  onChange={(e) => setForm({ ...form, dailyLimit: e.target.value })}
                  required
                />
              </div>
              <div className="flex items-center space-x-2 pb-2">
                <Checkbox
                  id="smtp-is-primary"
                  checked={form.isPrimary}
                  onCheckedChange={(checked) => setForm({ ...form, isPrimary: checked === true })}
                />
                <Label htmlFor="smtp-is-primary" className="text-xs cursor-pointer">
                  Set as Primary Sender
                </Label>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setEditorOpen(false)} className="text-xs">
                Cancel
              </Button>
              <Button type="submit" disabled={savingAccount} className="bg-blue-600 hover:bg-blue-700 text-xs">
                {savingAccount ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Verifying &amp; Saving...
                  </>
                ) : (
                  "Verify & Save"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
