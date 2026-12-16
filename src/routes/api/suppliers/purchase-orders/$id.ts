import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { purchaseOrderSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

async function _GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: po } = await supabaseAdmin
    .from("purchase_orders")
    .select("*, supplier:vendors(id, name, contactName, phone, email)")
    .eq("id", params.id)
    .maybeSingle();

  if (!po || po.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: items } = await supabaseAdmin
    .from("purchase_order_items")
    .select("*, material:materials(id, name, unit)")
    .eq("purchaseOrderId", params.id);

  return NextResponse.json({ ...po, items: items ?? [] });
}

async function _PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: existing } = await supabaseAdmin
    .from("purchase_orders")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = purchaseOrderSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: po } = await supabaseAdmin
    .from("purchase_orders")
    .update({ ...parsed.data, updatedAt: new Date().toISOString() })
    .eq("id", params.id)
    .select("*, supplier:vendors(id, name)")
    .maybeSingle();

  if (po) {
    const event = parsed.data.status ? "PO_STATUS_CHANGED" : "PO_UPDATED";
    await logActivity({
      organizationId: user.organizationId,
      actorId: user.id,
      eventType: event,
      entityType: "purchase_order",
      entityId: po.id,
      metadata: { status: parsed.data.status },
    });
  }

  return NextResponse.json(po);
}

async function _DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: existing } = await supabaseAdmin
    .from("purchase_orders")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await supabaseAdmin.from("purchase_orders").delete().eq("id", params.id);
  return NextResponse.json({ success: true });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/suppliers/purchase-orders/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      PATCH: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_PATCH as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      DELETE: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_DELETE as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
