import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { productionJobSchema } from "@/lib/validation";
import { randomUUID } from "crypto";
import { logActivity } from "@/lib/activity";

function normalizeJob(row: any) {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    assignedToId: row.assignedtoid ?? null,
    assignedTo: row.assignedTo ?? null,
    customerOrderId: row.customerorderid ?? null,
    customerOrder: row.customerOrder
      ? {
          id: row.customerOrder.id,
          customerName: row.customerOrder.customername ?? row.customerOrder.customerName,
          orderNumber: row.customerOrder.ordernumber ?? row.customerOrder.orderNumber,
        }
      : null,
    estimatedHours: row.estimatedhours ?? null,
    actualHours: row.actualhours ?? null,
    dueDate: row.duedate ?? null,
    completedAt: row.completedat ?? null,
    notes: row.notes ?? null,
    createdAt: row.createdat,
    updatedAt: row.updatedat,
  };
}

async function _GET(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const assignedToId = searchParams.get("assignedToId") || undefined;

  let q = supabaseAdmin
    .from("production_jobs")
    .select("*, assignedTo:users(id, name), customerOrder:customer_orders(id, customername, ordernumber)")
    .eq("organizationid", user.organizationId)
    .order("createdat", { ascending: false });

  if (status) q = q.eq("status", status);
  if (assignedToId) q = q.eq("assignedtoid", assignedToId);

  const { data: jobs } = await q;
  return NextResponse.json((jobs ?? []).map(normalizeJob));
}

async function _POST(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const body = await req.json();
  const parsed = productionJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const { data: job, error } = await supabaseAdmin
    .from("production_jobs")
    .insert({
      id: randomUUID(),
      title: d.title,
      assignedtoid: d.assignedToId ?? null,
      customerorderid: d.customerOrderId ?? null,
      estimatedhours: d.estimatedHours ?? null,
      duedate: d.dueDate ?? null,
      notes: d.notes ?? null,
      status: d.status ?? "QUEUED",
      organizationid: user.organizationId,
      createdbyid: user.id,
    })
    .select("*, assignedTo:users(id, name), customerOrder:customer_orders(id, customername, ordernumber)")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (job) {
    await logActivity({
      organizationId: user.organizationId,
      actorId: user.id,
      eventType: "JOB_CREATED",
      entityType: "production_job",
      entityId: job.id,
      metadata: { name: d.title },
    });
  }

  return NextResponse.json(job ? normalizeJob(job) : null, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
