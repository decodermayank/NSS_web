import { getServerSession } from "next-auth/next"
import { NextResponse } from "next/server"
import { authOptions } from "@/lib/auth"
import { hasPermission, type PermissionKey } from "@/lib/permissions"

export async function requireAdminSession() {
  const session = (await getServerSession(authOptions)) as any
  if (!session?.user?.id) {
    return {
      error: NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 }),
      session: null,
    }
  }

  const role = session.user.role
  if (role !== "admin" && role !== "sub-admin") {
    return {
      error: NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 }),
      session: null,
    }
  }

  if (role === "sub-admin") {
    const perms: string[] = session.user.permissions || []
    const allowed =
      hasPermission(perms, "events.view" as PermissionKey) ||
      hasPermission(perms, "events.manage" as PermissionKey) ||
      hasPermission(perms, "system.admin" as PermissionKey)
    if (!allowed) {
      return {
        error: NextResponse.json({ success: false, message: "Permission denied" }, { status: 403 }),
        session: null,
      }
    }
  }

  return { error: null, session }
}
