import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { resolveAttendanceTarget } from "@/lib/attendance";

async function _POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const target = await resolveAttendanceTarget(params.id);
  if (!target.ok) return target.response;
  const targetUserId = target.userId;

  const today = new Date().toISOString().split("T")[0];

  const { data: existing } = await supabaseAdmin
    .from("attendance")
    .select("*")
    .eq("organizationId", user.organizationId)
    .eq("userId", targetUserId)
    .eq("date", today)
    .maybeSingle();

  if (!existing?.clockIn) {
    return NextResponse.json({ error: "Not clocked in today" }, { status: 400 });
  }

  if (existing.clockOut) {
    return NextResponse.json({ error: "Already clocked out today" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const { data: record } = await supabaseAdmin
    .from("attendance")
    .update({ clockOut: now, updatedAt: now })
    .eq("id", existing.id)
    .select("*, user:users(id, name, image)")
    .maybeSingle();

  if (record) {
    await logActivity({ organizationId: user.organizationId, actorId: user.id, eventType: "CLOCKED_OUT", entityType: "attendance", entityId: record.id });
  }

  return NextResponse.json(record);
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/attendance/$id/clock-out")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
