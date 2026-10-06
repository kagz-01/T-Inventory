import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser, canManageAttendanceFor } from "@/lib/permissions";

export type AttendanceTargetResult =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

// Resolves who a request is trying to write attendance for, and refuses
// anything outside the caller's own org. Without the org check a manager
// could pass any user id — including one from a different organization — and
// the insert would happily create the row.
export async function resolveAttendanceTarget(
  targetUserId: string | undefined
): Promise<AttendanceTargetResult> {
  const actor = await requireOrgUser();
  if (!actor) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!targetUserId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "userId required" },
        { status: 400 }
      ),
    };
  }

  if (!canManageAttendanceFor(actor, targetUserId)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "You can only record attendance for yourself" },
        { status: 403 }
      ),
    };
  }

  const { data: target } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("id", targetUserId)
    .eq("organizationId", actor.organizationId)
    .eq("active", true)
    .maybeSingle();

  if (!target) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No active member with that id in this organization" },
        { status: 404 }
      ),
    };
  }

  return { ok: true, userId: target.id };
}