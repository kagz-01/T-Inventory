import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { customerOrderSchema } from "@/lib/validation";
import { randomUUID } from "crypto";
import { logActivity } from "@/lib/activity";

async function _GET(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const orderType = searchParams.get("orderType") || undefined;
  const search = searchParams.get("search") || undefined;

  let q = supabaseAdmin
    .from("customer_orders")
    .select("*")
    .eq("organizationId", user.organizationId)
    .order("createdAt", { ascending: false });

  if (status) q = q.eq("status", status);
  if (orderType) q = q.eq("orderType", orderType);
  if (search) q = q.ilike("customerName", `%${search}%`);

  const { data: orders } = await q;
  return NextResponse.json(orders ?? []);
}

async function _POST(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const body = await req.json();
  const parsed = customerOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: order } = await supabaseAdmin
    .from("customer_orders")
    .insert({
      id: randomUUID(),
      ...parsed.data,
      status: parsed.data.status ?? "ENQUIRY",
      organizationId: user.organizationId,
      createdById: user.id,
    })
    .select()
    .maybeSingle();

  if (order) {
    await logActivity({
      organizationId: user.organizationId,
      actorId: user.id,
      eventType: "ORDER_CREATED",
      entityType: "customer_order",
      entityId: order.id,
      metadata: { name: parsed.data.customerName, orderType: parsed.data.orderType },
    });
  }

  return NextResponse.json(order, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/orders")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
