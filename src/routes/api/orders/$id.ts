import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { customerOrderSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

async function _GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: order } = await supabaseAdmin
    .from("customer_orders")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!order || order.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: items } = await supabaseAdmin
    .from("customer_order_items")
    .select("*")
    .eq("customerOrderId", params.id);

  const { data: tasks } = await supabaseAdmin
    .from("sourcing_tasks")
    .select("id, title, status, assignedTo:users(id, name)")
    .eq("customerOrderId", params.id);

  const { data: jobs } = await supabaseAdmin
    .from("production_jobs")
    .select("id, title, status, assignedTo:users(id, name), dueDate, completedAt")
    .eq("customerOrderId", params.id);

  return NextResponse.json({
    ...order,
    items: items ?? [],
    tasks: tasks ?? [],
    jobs: jobs ?? [],
  });
}

async function _PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: existing } = await supabaseAdmin
    .from("customer_orders")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = customerOrderSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: order } = await supabaseAdmin
    .from("customer_orders")
    .update({ ...parsed.data, updatedAt: new Date().toISOString() })
    .eq("id", params.id)
    .select()
    .maybeSingle();

  if (order) {
    const event = parsed.data.status ? "ORDER_STATUS_CHANGED" : "ORDER_UPDATED";
    await logActivity({
      organizationId: user.organizationId,
      actorId: user.id,
      eventType: event,
      entityType: "customer_order",
      entityId: order.id,
      metadata: { name: order.customerName, status: parsed.data.status },
    });
  }

  return NextResponse.json(order);
}

async function _DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: existing } = await supabaseAdmin
    .from("customer_orders")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await supabaseAdmin.from("customer_orders").delete().eq("id", params.id);
  return NextResponse.json({ success: true });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/orders/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      PATCH: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_PATCH as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      DELETE: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_DELETE as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
