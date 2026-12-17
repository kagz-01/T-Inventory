import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser, canManageCatalogue } from "@/lib/permissions";
import { vendorSchema } from "@/lib/validation";

function normalizeVendor(row: any) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    address: row.address ?? null,
    contactName: row.contactname ?? null,
    phone: row.phone ?? null,
    email: row.email ?? null,
    notes: row.notes ?? null,
    organizationId: row.organizationid,
    createdAt: row.createdat,
    materialLinks: row.materialLinks ?? [],
  };
}

async function _GET(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || undefined;
  const type = searchParams.get("type") || undefined;

  let q: any = supabaseAdmin
    .from("vendors")
    .select("*")
    .eq("organizationid", user.organizationId);
  if (search) q = q.ilike("name", `%${search}%`);
  if (type) q = q.eq("type", type);
  q = q.order("name", { ascending: true });
  const { data: vendors } = await q;

  const result = [];
  for (const v of vendors ?? []) {
    const { data: links } = await supabaseAdmin
      .from("vendor_materials")
      .select("*")
      .eq("vendorid", v.id);
    for (const l of links ?? []) {
      const { data: m } = await supabaseAdmin
        .from("materials")
        .select("id,name,unit")
        .eq("id", l.materialid)
        .maybeSingle();
      (l as any).material = m ?? null;
    }
    (v as any).materialLinks = links ?? [];
    result.push(normalizeVendor(v));
  }

  return NextResponse.json(result);
}

async function _POST(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageCatalogue(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = vendorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const { data: vendor, error } = await supabaseAdmin
    .from("vendors")
    .insert({
      name: d.name,
      type: d.type,
      address: d.address ?? null,
      contactname: d.contactName ?? null,
      phone: d.phone ?? null,
      email: d.email ?? null,
      notes: d.notes ?? null,
      organizationid: user.organizationId,
    })
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(vendor ? normalizeVendor(vendor) : null, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/vendors")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
