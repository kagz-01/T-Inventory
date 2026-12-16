import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { productionJobSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

async function _GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .select("*, assignedTo:users(id, name), customerOrder:customer_orders(id, customerName, orderNumber)")
    .eq("id", params.id)
    .maybeSingle();

  if (!job || job.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: materials } = await supabaseAdmin
    .from("production_materials")
    .select("*, material:materials(id, name, unit), issuedByUser:users(id, name)")
    .eq("productionJobId", params.id);

  return NextResponse.json({ ...job, materials: materials ?? [] });
}

async function _PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: existing } = await supabaseAdmin
    .from("production_jobs")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = productionJobSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // A closed job has its cost and margin frozen. Editing the quoted amount
  // afterwards would silently restate that frozen margin, so the commercial
  // fields are locked. Descriptive fields stay editable.
  const commercialFields: (keyof typeof parsed.data)[] = ["quotedAmount"];
  const touchingClosed = commercialFields.some((field) => parsed.data[field] !== undefined);

  if (existing.costedAt && touchingClosed) {
    return NextResponse.json(
      { error: "This job is closed. Its quoted amount and margin are frozen." },
      { status: 409 }
    );
  }

  const updateData: any = { ...parsed.data, updatedAt: new Date().toISOString() };
  if (parsed.data.status === "COMPLETED" && !existing.completedAt) {
    updateData.completedAt = new Date().toISOString();
  }

  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .update(updateData)
    .eq("id", params.id)
    .select("*, assignedTo:users(id, name), customerOrder:customer_orders(id, customerName, orderNumber)")
    .maybeSingle();

  if (job) {
    const event = parsed.data.status ? "JOB_STATUS_CHANGED" : "JOB_UPDATED";
    await logActivity({
      organizationId: user.organizationId,
      actorId: user.id,
      eventType: event,
      entityType: "production_job",
      entityId: job.id,
      metadata: { name: job.title, status: parsed.data.status },
    });
  }

  return NextResponse.json(job);
}

async function _DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: existing } = await supabaseAdmin
    .from("production_jobs")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await supabaseAdmin.from("production_jobs").delete().eq("id", params.id);
  return NextResponse.json({ success: true });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      PATCH: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_PATCH as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      DELETE: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_DELETE as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
