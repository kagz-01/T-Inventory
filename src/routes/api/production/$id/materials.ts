import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { productionMaterialSchema } from "@/lib/validation";
import { randomUUID } from "crypto";

async function _GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .select("id, organizationId")
    .eq("id", params.id)
    .maybeSingle();

  if (!job || job.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: materials } = await supabaseAdmin
    .from("production_materials")
    .select("*, material:materials(id, name, unit), issuedByUser:users(id, name)")
    .eq("productionJobId", params.id)
    .order("issuedAt", { ascending: false });

  return NextResponse.json(materials ?? []);
}

async function _POST(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .select("id, organizationId")
    .eq("id", params.id)
    .maybeSingle();

  if (!job || job.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = productionMaterialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: material } = await supabaseAdmin
    .from("materials")
    .select("*")
    .eq("id", parsed.data.materialId)
    .maybeSingle();

  if (!material || material.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Material not found" }, { status: 404 });
  }

  if (parsed.data.quantityUsed > material.stockOnHand) {
    return NextResponse.json(
      { error: `Insufficient stock. Have ${material.stockOnHand} ${material.unit}` },
      { status: 400 }
    );
  }

  // Freeze the cost at issue time. Costing this job later from today's supplier
  // quote would silently rewrite its margin every time a vendor changes price.
  const unitCost = typeof material.costPerUnit === "number" ? material.costPerUnit : null;

  const { data: prodMaterial } = await supabaseAdmin
    .from("production_materials")
    .insert({
      id: randomUUID(),
      productionJobId: params.id,
      materialId: parsed.data.materialId,
      quantityUsed: parsed.data.quantityUsed,
      unitCost,
      issuedBy: user.id,
    })
    .select("*, material:materials(id, name, unit), issuedByUser:users(id, name)")
    .maybeSingle();

  await supabaseAdmin.from("stock_movements").insert({
    id: randomUUID(),
    organizationId: user.organizationId,
    materialId: parsed.data.materialId,
    type: "ISSUED",
    quantity: parsed.data.quantityUsed,
    unitCost,
    referenceType: "PRODUCTION_JOB",
    referenceId: params.id,
    notes: "Issued to job",
    actorId: user.id,
  });

  // Conditional update rather than read-modify-write: the row only changes if
  // stockOnHand is still what we read. Two operators issuing the last sheet at
  // once would otherwise both succeed and drive stock negative.
  const { data: updated, error: updateError } = await supabaseAdmin
    .from("materials")
    .update({
      stockOnHand: material.stockOnHand - parsed.data.quantityUsed,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", parsed.data.materialId)
    .eq("stockOnHand", material.stockOnHand)
    .select("id");

  if (updateError || !updated || updated.length === 0) {
    return NextResponse.json(
      { error: "Stock changed while issuing. Reload and try again." },
      { status: 409 }
    );
  }

  return NextResponse.json(prodMaterial, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production/$id/materials")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
