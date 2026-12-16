import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser, canViewAllAttendance } from "@/lib/permissions";
import { resolveAttendanceTarget } from "@/lib/attendance";
import { randomUUID } from "crypto";

async function _GET(req: NextRequest) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") || new Date().toISOString().split("T")[0];
  const requestedUserId = searchParams.get("userId") || undefined;

  // Employees only ever see their own attendance. Without a userId the query
  // would otherwise return every record in the org.
  if (!canViewAllAttendance(user.role) && requestedUserId !== user.id) {
    return NextResponse.json(
      { error: "You can only view your own attendance" },
      { status: 403 }
    );
  }

  let q = supabaseAdmin
    .from("attendance")
    .select("*, user:users(id, name, image)")
    .eq("organizationId", user.organizationId)
    .eq("date", date)
    .order("createdAt", { ascending: false });

  const effectiveUserId = requestedUserId ?? (canViewAllAttendance(user.role) ? undefined : user.id);
  if (effectiveUserId) q = q.eq("userId", effectiveUserId);

  const { data: records } = await q;
  return NextResponse.json(records ?? []);
}

async function _POST(req: NextRequest) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { userId, date, clockIn, clockOut, status, notes } = body;

  const target = await resolveAttendanceTarget(userId);
  if (!target.ok) return target.response;

  const { data: existing } = await supabaseAdmin
    .from("attendance")
    .select("*")
    .eq("organizationId", user.organizationId)
    .eq("userId", target.userId)
    .eq("date", date)
    .maybeSingle();

  if (existing) {
    const update: any = { updatedAt: new Date().toISOString() };
    if (clockIn) update.clockIn = clockIn;
    if (clockOut) update.clockOut = clockOut;
    if (status) update.status = status;
    if (notes !== undefined) update.notes = notes;

    const { data: record } = await supabaseAdmin
      .from("attendance")
      .update(update)
      .eq("id", existing.id)
      .select("*, user:users(id, name, image)")
      .maybeSingle();

    return NextResponse.json(record);
  }

  const { data: record } = await supabaseAdmin
    .from("attendance")
    .insert({
      id: randomUUID(),
      organizationId: user.organizationId,
      userId: target.userId,
      date,
      clockIn: clockIn || null,
      clockOut: clockOut || null,
      status: status || (clockIn ? "PRESENT" : "ABSENT"),
      notes: notes || null,
    })
    .select("*, user:users(id, name, image)")
    .maybeSingle();

  return NextResponse.json(record, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/attendance")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
