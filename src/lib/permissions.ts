import { Role } from "@/types/dbEnums";
import { getSessionFromRequest } from "@/lib/auth-server";
import { CompatResponse as NextResponse } from "@/lib/http-compat";

export type CurrentUser = {
  id: string;
  name?: string | null;
  email?: string | null;
  role: Role;
  organizationId: string | null;
};

export async function getCurrentUser(request?: Request): Promise<CurrentUser | null> {
  const session = await getSessionFromRequest(request);
  if (!session?.user) return null;
  return session.user as CurrentUser;
}

// Use this instead of getCurrentUser() in any route/page that touches org-scoped
// data (materials, vendors, tasks, projects, employees). Returns null if the
// caller isn't signed in OR hasn't been attached to an organization yet
// (mid-bootstrap, or something went wrong with invite consumption) — callers
// should treat that the same as "not authorized" rather than leak data.
export async function requireOrgUser(request?: Request): Promise<
  (CurrentUser & { organizationId: string }) | null
> {
  const user = await getCurrentUser(request);
  if (!user || !user.organizationId) return null;
  return user as CurrentUser & { organizationId: string };
}

export function canManageCatalogue(role: Role | string) {
  return role === Role.ADMIN;
}

export function canApprovePurchase(role: Role | string) {
  // Managers may approve purchases when delegated
  return role === Role.ADMIN || role === Role.MANAGER;
}

export function canReassignTask(role: Role | string) {
  // Admin and Manager can reassign tasks. Employees can only update their own status
  // (assignment ownership checks happen in route handlers).
  return role === Role.ADMIN || role === Role.MANAGER;
}

export function canManageTeam(role: Role | string) {
  // Only Admin can send/revoke invites and view member list.
  return role === Role.ADMIN;
}

export function canInviteRole(inviterRole: Role | string, targetRole: Role | string) {
  // Admins can invite Managers and Employees. Managers may invite Employees only.
  if (inviterRole === Role.ADMIN) return true;
  if (inviterRole === Role.MANAGER && targetRole === Role.EMPLOYEE) return true;
  return false;
}

export function isAdmin(role: Role | string) {
  return role === Role.ADMIN;
}

// Attendance is per-person data. A user may always act on their own record;
// Managers and Admins may act on anyone's. Anything else is a 403 — routes
// must resolve the target and confirm it belongs to the caller's org before
// writing, otherwise an arbitrary userId in the body reaches the insert.
export function canManageAttendanceFor(
  user: Pick<CurrentUser, "id" | "role">,
  targetUserId: string
) {
  if (user.id === targetUserId) return true;
  return user.role === Role.ADMIN || user.role === Role.MANAGER;
}

export function canViewAllAttendance(role: Role | string) {
  return role === Role.ADMIN || role === Role.MANAGER;
}

// Order, production, client and report data is commercially sensitive —
// Employees work tasks, not the commercial book. The sidebar already hides
// these routes from employees; these gates make that a real restriction.
export function canViewCommercialData(role: Role | string) {
  return role === Role.ADMIN || role === Role.MANAGER;
}

// Route-level guard for the commercial book (orders, production, clients,
// reports, purchasing). Routes must call this after requireOrgUser so the
// server enforces what the sidebar only hides.
export async function requireCommercialUser(): Promise<
  | (CurrentUser & { organizationId: string })
  | { error: Response }
> {
  const user = await requireOrgUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (!canViewCommercialData(user.role)) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return user;
}
