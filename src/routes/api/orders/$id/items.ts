import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { customerOrderItemSchema } from "@/lib/validation";
import { randomUUID } from "crypto";

async function _GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  // customer_order_items carries no organizationId of its own, so the only way to
  // know whose lines these are is to resolve the parent order first. Without this
  // a manager of any org can read another org's pricing by guessing an order id.
  const { data: order } = await supabaseAdmin
    .from("customer_orders")
    .select("id, organizationId")
    .eq("id", params.id)
    .maybeSingle();

  if (!order || order.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: items } = await supabaseAdmin
    .from("customer_order_items")
    .select("*")
    .eq("customerOrderId", params.id);

  return NextResponse.json(items ?? []);
}

async function _POST(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: existing } = await supabaseAdmin
    .from("customer_orders")
    .select("id, organizationId")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = customerOrderItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: item } = await supabaseAdmin
    .from("customer_order_items")
    .insert({ id: randomUUID(), customerOrderId: params.id, ...parsed.data })
    .select()
    .maybeSingle();

  return NextResponse.json(item, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/orders/$id/items")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
