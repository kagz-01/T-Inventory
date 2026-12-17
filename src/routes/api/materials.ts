import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser, canManageCatalogue } from "@/lib/permissions";
import { materialSchema } from "@/lib/validation";

function normalizeMaterial(row: any) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    unit: row.unit,
    stockOnHand: row.stockonhand ?? 0,
    reorderThreshold: row.reorderthreshold ?? 0,
    description: row.description ?? null,
    costPerUnit: row.costperunit ?? null,
    supplierId: row.supplierid ?? null,
    organizationId: row.organizationid,
    createdAt: row.createdat,
    updatedAt: row.updatedat,
    photos: row.photos ?? [],
    vendorLinks: row.vendorLinks ?? [],
  };
}

async function _GET(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || undefined;
  const lowStock = searchParams.get("lowStock") === "true";
  const search = searchParams.get("search") || undefined;

  let query = supabaseAdmin
    .from("materials")
    .select("*")
    .eq("organizationid", user.organizationId)
    .order("name", { ascending: true });
  if (category) query = query.eq("category", category);
  if (search) query = query.ilike("name", `%${search}%`);
  const { data: materials } = await query;
  const list = materials ?? [];

  const normalized = [];
  for (const m of list) {
    const { data: photos } = await supabaseAdmin
      .from("material_photos")
      .select("*")
      .eq("materialid", m.id)
      .order("createdat", { ascending: false })
      .limit(3);
    (m as any).photos = photos ?? [];
    const { data: links } = await supabaseAdmin
      .from("vendor_materials")
      .select("*")
      .eq("materialid", m.id);
    for (const l of links ?? []) {
      const { data: v } = await supabaseAdmin
        .from("vendors")
        .select("id,name")
        .eq("id", l.vendorid)
        .maybeSingle();
      (l as any).vendor = v ?? null;
    }
    (m as any).vendorLinks = links ?? [];
    normalized.push(normalizeMaterial(m));
  }

  const filtered = lowStock
    ? normalized.filter((m) => m.stockOnHand <= m.reorderThreshold)
    : normalized;

  return NextResponse.json(filtered);
}

async function _POST(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageCatalogue(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = materialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const { data: material, error } = await supabaseAdmin
    .from("materials")
    .insert({
      name: d.name,
      category: d.category,
      unit: d.unit,
      stockonhand: d.stockOnHand ?? 0,
      reorderthreshold: d.reorderThreshold ?? 0,
      description: d.description ?? null,
      organizationid: user.organizationId,
    })
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(material ? normalizeMaterial(material) : null, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/materials")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
