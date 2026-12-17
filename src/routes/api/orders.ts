import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { customerOrderSchema } from "@/lib/validation";
import { randomUUID } from "crypto";
import { logActivity } from "@/lib/activity";

function normalizeOrder(row: any) {
  return {
    id: row.id,
    orderNumber: row.ordernumber,
    customerName: row.customername,
    customerContact: row.customercontact,
    description: row.description,
    orderType: row.ordertype,
    status: row.status,
    quotedAmount: row.quotedamount,
    paidAmount: row.paidamount,
    dueDate: row.duedate,
    deliveryAddress: row.deliveryaddress,
    notes: row.notes,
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
  const orderType = searchParams.get("orderType") || undefined;
  const search = searchParams.get("search") || undefined;

  let q = supabaseAdmin
    .from("customer_orders")
    .select("*")
    .eq("organizationid", user.organizationId)
    .order("createdat", { ascending: false });

  if (status) q = q.eq("status", status);
  if (orderType) q = q.eq("ordertype", orderType);
  if (search) q = q.ilike("customername", `%${search}%`);

  const { data: orders } = await q;
  return NextResponse.json((orders ?? []).map(normalizeOrder));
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

  const d = parsed.data;
  const { data: order, error } = await supabaseAdmin
    .from("customer_orders")
    .insert({
      id: randomUUID(),
      customername: d.customerName,
      customercontact: d.customerContact ?? null,
      description: d.description,
      ordertype: d.orderType,
      status: d.status ?? "ENQUIRY",
      quotedamount: d.quotedAmount ?? null,
      paidamount: d.paidAmount ?? null,
      duedate: d.dueDate ?? null,
      deliveryaddress: d.deliveryAddress ?? null,
      notes: d.notes ?? null,
      organizationid: user.organizationId,
      createdbyid: user.id,
    })
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (order) {
    await logActivity({
      organizationId: user.organizationId,
      actorId: user.id,
      eventType: "ORDER_CREATED",
      entityType: "customer_order",
      entityId: order.id,
      metadata: { name: d.customerName, orderType: d.orderType },
    });
  }

  return NextResponse.json(order ? normalizeOrder(order) : null, { status: 201 });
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
