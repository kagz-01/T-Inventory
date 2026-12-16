import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { purchaseOrderSchema } from "@/lib/validation";
import { randomUUID } from "crypto";
import { logActivity } from "@/lib/activity";

async function _GET(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const supplierId = searchParams.get("supplierId") || undefined;

  let q = supabaseAdmin
    .from("purchase_orders")
    .select("*, supplier:vendors(id, name)")
    .eq("organizationId", user.organizationId)
    .order("createdAt", { ascending: false });

  if (status) q = q.eq("status", status);
  if (supplierId) q = q.eq("supplierId", supplierId);

  const { data: orders } = await q;
  return NextResponse.json(orders ?? []);
}

async function _POST(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const body = await req.json();
  const parsed = purchaseOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: po } = await supabaseAdmin
    .from("purchase_orders")
    .insert({
      id: randomUUID(),
      ...parsed.data,
      status: parsed.data.status ?? "DRAFT",
      organizationId: user.organizationId,
      createdById: user.id,
    })
    .select("*, supplier:vendors(id, name)")
    .maybeSingle();

  if (po) {
    await logActivity({
      organizationId: user.organizationId,
      actorId: user.id,
      eventType: "PO_CREATED",
      entityType: "purchase_order",
      entityId: po.id,
      metadata: { name: `PO for ${parsed.data.supplierId}` },
    });
  }

  return NextResponse.json(po, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/suppliers/purchase-orders")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
