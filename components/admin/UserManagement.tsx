"use client"

import { useState, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import {
  PERMISSION_CATEGORIES,
  HIERARCHY_ROLES,
  getPermissionsByCategory,
  getDefaultPermissionsForHierarchy,
  getHierarchyRoleMeta,
} from "@/lib/permissions"
import { Loader2, UserPlus, Pencil, Trash2, X, Shield, RotateCcw, Check } from "lucide-react"

interface User {
  _id: string
  name: string
  email: string
  role: "admin" | "sub-admin" | "user" | "volunteer"
  permissions: string[]
  createdAt: string
  updatedAt: string
  status?: string
  hierarchy?: string
  assignedUnits?: string[]
}

interface UserFormState {
  name: string
  email: string
  role: "admin" | "sub-admin" | "user" | "volunteer"
  hierarchy: string
  permissions: string[]
  password: string
  assignedUnits: string[]
}

const INITIAL_FORM_STATE: UserFormState = {
  name: "",
  email: "",
  role: "sub-admin",
  hierarchy: "",
  permissions: [],
  password: "",
  assignedUnits: [],
}

const UNITS = ["1", "2", "3", "4", "5", "6"]

export default function UserManagement() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [creating, setCreating] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [formData, setFormData] = useState<UserFormState>(INITIAL_FORM_STATE)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [searching, setSearching] = useState(false)

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    fetchUsers()
  }, [])

  const resetForm = () => {
    setFormData(INITIAL_FORM_STATE)
    setSearchQuery("")
    setShowSearchResults(false)
    setSearchResults([])
  }

  const searchVolunteers = async (query: string) => {
    if (!query || query.trim().length < 2) {
      setSearchResults([])
      setShowSearchResults(false)
      return
    }

    setSearching(true)
    try {
      const response = await fetch(`/api/admin/users/search-volunteers?q=${encodeURIComponent(query)}`)
      const data = await response.json()
      if (data.success) {
        setSearchResults(data.volunteers || [])
        setShowSearchResults(true)
      }
    } catch (error) {
      console.error("Error searching volunteers:", error)
    } finally {
      setSearching(false)
    }
  }

  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
    setFormData((prev) => ({ ...prev, name: value }))

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current)
    }

    searchTimeoutRef.current = setTimeout(() => {
      searchVolunteers(value)
    }, 300)
  }

  const selectVolunteer = (volunteer: any) => {
    setFormData((prev) => ({
      ...prev,
      name: volunteer.name,
      email: volunteer.email,
    }))
    setSearchQuery(volunteer.name)
    setShowSearchResults(false)
    setSearchResults([])
  }

  const fetchUsers = async () => {
    try {
      const response = await fetch("/api/admin/users")
      const data = await response.json()
      if (data.success) {
        setUsers(data.users)
      }
    } catch (error) {
      console.error("Error fetching users:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleHierarchyChange = (newHierarchy: string, applyDefaults: boolean) => {
    const meta = getHierarchyRoleMeta(newHierarchy)
    setFormData((prev) => {
      const nextPermissions = applyDefaults
        ? getDefaultPermissionsForHierarchy(newHierarchy)
        : prev.permissions
      const nextUnits =
        applyDefaults && meta?.scope === "all-units" ? [] : prev.assignedUnits
      return {
        ...prev,
        hierarchy: newHierarchy,
        permissions: nextPermissions,
        assignedUnits: nextUnits,
      }
    })
  }

  const handleCreateUser = async () => {
    if (creating) return
    setCreating(true)
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData, role: "sub-admin" }),
      })

      const data = await response.json()
      if (data.success) {
        setShowCreateModal(false)
        resetForm()
        fetchUsers()
        alert("Sub-Admin created successfully! Email sent with login credentials.")
      } else {
        alert("Error creating user: " + data.message)
      }
    } catch (error) {
      console.error("Error creating user:", error)
      alert("Error creating user")
    } finally {
      setCreating(false)
    }
  }

  const handleUpdateUser = async () => {
    if (!selectedUser || updating) return
    setUpdating(true)
    try {
      const response = await fetch(`/api/admin/users/${selectedUser._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      const data = await response.json()
      if (data.success) {
        setShowEditModal(false)
        setSelectedUser(null)
        resetForm()
        fetchUsers()
      } else {
        alert("Error updating user: " + data.message)
      }
    } catch (error) {
      console.error("Error updating user:", error)
      alert("Error updating user")
    } finally {
      setUpdating(false)
    }
  }

  const handleDeleteUser = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user?")) return

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
      })

      const data = await response.json()
      if (data.success) {
        fetchUsers()
      } else {
        alert("Error deleting user: " + data.message)
      }
    } catch (error) {
      console.error("Error deleting user:", error)
      alert("Error deleting user")
    }
  }

  const openEditModal = (user: User) => {
    setSelectedUser(user)
    setFormData({
      name: user.name,
      email: user.email,
      role: user.role,
      hierarchy: user.hierarchy || "",
      permissions: user.permissions || [],
      password: "",
      assignedUnits: user.assignedUnits || [],
    })
    setSearchQuery(user.name)
    setShowEditModal(true)
  }

  const handlePermissionChange = (permission: string, checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      permissions: checked
        ? [...prev.permissions, permission]
        : prev.permissions.filter((p) => p !== permission),
    }))
  }

  const toggleCategoryPermissions = (categoryKeys: string[], allSelected: boolean) => {
    setFormData((prev) => {
      const remaining = prev.permissions.filter((p) => !categoryKeys.includes(p))
      return {
        ...prev,
        permissions: allSelected ? remaining : [...remaining, ...categoryKeys],
      }
    })
  }

  const toggleUnit = (unit: string) => {
    setFormData((prev) => ({
      ...prev,
      assignedUnits: prev.assignedUnits.includes(unit)
        ? prev.assignedUnits.filter((u) => u !== unit)
        : [...prev.assignedUnits, unit],
    }))
  }

  const getRoleBadge = (role: string) => {
    const roleStyles = {
      admin: "bg-red-100 text-red-800 border-red-200",
      "sub-admin": "bg-blue-100 text-blue-800 border-blue-200",
      volunteer: "bg-green-100 text-green-800 border-green-200",
      user: "bg-gray-100 text-gray-800 border-gray-200",
    }

    return (
      <span
        className={`px-2.5 py-0.5 text-xs font-medium rounded-full border ${roleStyles[role as keyof typeof roleStyles] || roleStyles.user}`}
      >
        {role.charAt(0).toUpperCase() + role.slice(1).replace("-", " ")}
      </span>
    )
  }

  const getHierarchyBadge = (hierarchy?: string) => {
    if (!hierarchy) return null
    const meta = getHierarchyRoleMeta(hierarchy)
    const label = meta ? meta.label : hierarchy.replace("-", " ")
    return (
      <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 capitalize">
        {label}
      </span>
    )
  }

  const permissionsByCategory = getPermissionsByCategory()
  const selectedHierarchyMeta = getHierarchyRoleMeta(formData.hierarchy)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  const renderUnitsAndPermissions = (isEdit: boolean) => (
    <>
      {/* Step 3: Assigned Units */}
      <div className="rounded-xl border border-border bg-muted/20 p-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-semibold text-foreground">Assigned Units</label>
          <span className="text-xs font-medium text-muted-foreground">
            {formData.assignedUnits.length === 0
              ? "All Units (Unrestricted)"
              : `${formData.assignedUnits.length} unit(s) selected`}
          </span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {UNITS.map((unit) => {
            const active = formData.assignedUnits.includes(unit)
            return (
              <button
                key={unit}
                type="button"
                onClick={() => toggleUnit(unit)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
                Unit {unit}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          {selectedHierarchyMeta?.scope === "all-units"
            ? `${selectedHierarchyMeta.label} can view data across all units by default. Leave empty for All Units.`
            : "Select specific units this position manages. Leave empty for all units."}
        </p>
      </div>

      {/* Step 4: Permissions */}
      <div className="rounded-xl border border-border bg-muted/20 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <label className="text-sm font-semibold text-foreground">Permissions</label>
            <p className="text-xs text-muted-foreground">
              {formData.permissions.length} permission(s) enabled — customize anytime
            </p>
          </div>
          {formData.hierarchy && (
            <button
              type="button"
              onClick={() =>
                setFormData((prev) => ({
                  ...prev,
                  permissions: getDefaultPermissionsForHierarchy(prev.hierarchy),
                }))
              }
              className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isEdit ? "Apply Position Defaults" : "Reset to Defaults"}
            </button>
          )}
        </div>

        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
          {Object.entries(permissionsByCategory).map(([category, permissions]) => {
            const categoryKeys = permissions.map((p) => p.key)
            const selectedCount = categoryKeys.filter((k) => formData.permissions.includes(k)).length
            const allSelected = selectedCount === categoryKeys.length

            return (
              <div key={category} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                    {PERMISSION_CATEGORIES[category as keyof typeof PERMISSION_CATEGORIES]}
                  </h4>
                  <button
                    type="button"
                    onClick={() => toggleCategoryPermissions(categoryKeys, allSelected)}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {allSelected ? "Clear" : "Select all"} ({selectedCount}/{categoryKeys.length})
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {permissions.map(({ key, description }) => (
                    <label
                      key={key}
                      className="flex items-start gap-2 text-xs text-foreground cursor-pointer rounded px-1.5 py-1 hover:bg-muted/50"
                    >
                      <input
                        type="checkbox"
                        checked={formData.permissions.includes(key)}
                        onChange={(e) => handlePermissionChange(key, e.target.checked)}
                        className="mt-0.5 rounded border-border"
                      />
                      <span>{description}</span>
                    </label>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )

  return (
    <>
      <div className="flex justify-end items-center mb-6">
        <button
          onClick={() => {
            resetForm()
            setShowCreateModal(true)
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 shadow-xs font-medium text-sm transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          Create Sub-Admin
        </button>
      </div>

      {/* Users Table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Role & Position
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Permissions
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Created
                </th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((user) => (
                <tr key={user._id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-foreground">{user.name}</div>
                      <div className="text-xs text-muted-foreground">{user.email}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {getRoleBadge(user.role)}
                      {getHierarchyBadge(user.hierarchy)}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-foreground">{user.permissions.length} permissions</div>
                    {user.assignedUnits && user.assignedUnits.length > 0 && (
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Units: {user.assignedUnits.join(", ")}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-muted-foreground">
                    {new Date(user.createdAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        onClick={() => openEditModal(user)}
                        className="inline-flex items-center text-primary hover:text-primary/80 text-sm font-medium px-2 py-1 rounded hover:bg-primary/10 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5 mr-1" />
                        Edit
                      </button>
                      {user.role !== "admin" && (
                        <button
                          onClick={() => handleDeleteUser(user._id)}
                          className="inline-flex items-center text-destructive hover:text-destructive/80 text-sm font-medium px-2 py-1 rounded hover:bg-destructive/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" />
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Sub-Admin Modal */}
      {showCreateModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[100] p-3 sm:p-4 animate-in fade-in">
            <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl p-5 sm:p-6 w-full max-w-3xl max-h-[90dvh] overflow-y-auto smooth-modal">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">Create Sub-Admin Account</h3>
                  <p className="text-xs text-muted-foreground">
                    Choose a position first to auto-fill default permissions, then customize as needed.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  resetForm()
                }}
                className="text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              {/* Step 1: Position / Hierarchy Role */}
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-foreground">
                    1. Select Position / Hierarchy Role <span className="text-destructive">*</span>
                  </label>
                  <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                    Role: Sub-Admin
                  </span>
                </div>
                <select
                  value={formData.hierarchy}
                  onChange={(e) => handleHierarchyChange(e.target.value, true)}
                  className="w-full px-3 py-2.5 border border-border rounded-lg bg-background text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="">Choose position (President, Convener, Program Officer, Mentor...)</option>
                  {HIERARCHY_ROLES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {selectedHierarchyMeta && (
                  <p className="text-xs text-primary font-medium mt-2">
                    Default Access: {selectedHierarchyMeta.summary}
                  </p>
                )}
              </div>

              {/* Step 2: Account Details */}
              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
                <div className="text-sm font-semibold text-foreground">2. Account Details</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="relative">
                    <label className="block text-xs font-medium text-foreground mb-1.5">
                      Name <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      onFocus={() => {
                        if (searchResults.length > 0) setShowSearchResults(true)
                      }}
                      onBlur={() => {
                        setTimeout(() => setShowSearchResults(false), 200)
                      }}
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                      placeholder="Search existing volunteer or enter name..."
                    />
                    {showSearchResults && searchResults.length > 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-52 overflow-y-auto">
                        {searchResults.map((volunteer) => (
                          <button
                            key={volunteer._id}
                            type="button"
                            onClick={() => selectVolunteer(volunteer)}
                            className="w-full text-left px-3 py-2 hover:bg-muted transition-colors border-b border-border last:border-b-0"
                          >
                            <div className="text-sm font-medium text-foreground">{volunteer.name}</div>
                            <div className="text-xs text-muted-foreground">{volunteer.email}</div>
                          </button>
                        ))}
                      </div>
                    )}
                    {searching && (
                      <div className="absolute right-3 top-8 text-muted-foreground">
                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1.5">
                      Email <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                      placeholder="name@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Password (Optional — leave blank to auto-generate)
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                    placeholder="Enter password (min 6 chars) or leave blank"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    If left blank, a temporary password is generated and emailed (user will be asked to change it on first login).
                  </p>
                </div>
              </div>

              {renderUnitsAndPermissions(false)}
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-border">
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  resetForm()
                }}
                className="px-4 py-2 text-sm font-medium text-foreground border border-border rounded-lg hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateUser}
                disabled={!formData.name || !formData.email || !formData.hierarchy || creating}
                className="px-5 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {creating ? "Creating..." : "Create Sub-Admin"}
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Edit User Modal */}
      {showEditModal &&
        selectedUser &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[100] p-3 sm:p-4 animate-in fade-in">
            <div className="bg-card text-card-foreground border border-border rounded-2xl shadow-2xl p-5 sm:p-6 w-full max-w-3xl max-h-[90dvh] overflow-y-auto smooth-modal">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-border">
              <div>
                <h3 className="text-lg font-semibold text-foreground">Edit User</h3>
                <p className="text-xs text-muted-foreground">
                  Update position, unit assignment, and permissions.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setSelectedUser(null)
                  resetForm()
                }}
                className="text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1.5">Name</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1.5">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                      disabled={selectedUser.role === "admin"}
                    />
                  </div>
                </div>

                {selectedUser.role !== "admin" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-foreground mb-1.5">Access Role</label>
                      <select
                        value={formData.role}
                        onChange={(e) => setFormData((prev) => ({ ...prev, role: e.target.value as any }))}
                        className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                      >
                        <option value="sub-admin">Sub-Admin</option>
                        <option value="volunteer">Volunteer (Demote)</option>
                      </select>
                    </div>

                    {formData.role !== "volunteer" && (
                      <div>
                        <label className="block text-xs font-medium text-foreground mb-1.5">
                          Position / Hierarchy Role
                        </label>
                        <select
                          value={formData.hierarchy}
                          onChange={(e) => handleHierarchyChange(e.target.value, false)}
                          className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                        >
                          <option value="">Select position</option>
                          {HIERARCHY_ROLES.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {selectedUser.role !== "admin" && formData.role !== "volunteer" && renderUnitsAndPermissions(true)}
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-border">
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setSelectedUser(null)
                  resetForm()
                }}
                className="px-4 py-2 text-sm font-medium text-foreground border border-border rounded-lg hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateUser}
                disabled={updating}
                className="px-5 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
              >
                {updating ? "Updating..." : "Update User"}
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  )
}
