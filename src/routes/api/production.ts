import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { productionJobSchema } from "@/lib/validation";
import { randomUUID } from "crypto";
import { logActivity } from "@/lib/activity";

async function _GET(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const assignedToId = searchParams.get("assignedToId") || undefined;

  let q = supabaseAdmin
    .from("production_jobs")
    .select("*, assignedTo:users(id, name), customerOrder:customer_orders(id, customerName, orderNumber)")
    .eq("organizationId", user.organizationId)
    .order("createdAt", { ascending: false });

  if (status) q = q.eq("status", status);
  if (assignedToId) q = q.eq("assignedToId", assignedToId);

  const { data: jobs } = await q;
  return NextResponse.json(jobs ?? []);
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

  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .insert({
      id: randomUUID(),
      ...parsed.data,
      status: parsed.data.status ?? "QUEUED",
      organizationId: user.organizationId,
      createdById: user.id,
    })
    .select("*, assignedTo:users(id, name), customerOrder:customer_orders(id, customerName, orderNumber)")
    .maybeSingle();

  if (job) {
    await logActivity({
      organizationId: user.organizationId,
      actorId: user.id,
      eventType: "JOB_CREATED",
      entityType: "production_job",
      entityId: job.id,
      metadata: { name: parsed.data.title },
    });
  }

  return NextResponse.json(job, { status: 201 });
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
