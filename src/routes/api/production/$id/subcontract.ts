import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { randomUUID } from "crypto";
import { z } from "zod";

const bodySchema = z.object({
  description: z.string().trim().min(1).max(240),
  amount: z.number().min(0),
  vendorId: z.string().optional(),
  status: z.enum(["QUOTED", "INVOICED", "PAID"]).default("QUOTED"),
  invoiceRef: z.string().trim().max(80).optional(),
  completedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

// Work sent to an outside vendor (embroidery, screen print). It belongs in the
// job's cost but must never touch materials.stockOnHand — nothing was received
// into stock.
async function _POST(req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .select("id, title, costedAt")
    .eq("id", params.id)
    .eq("organizationId", user.organizationId)
    .maybeSingle();

  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (job.costedAt) {
    return NextResponse.json(
      { error: "This job is closed. Reopen it before adding costs." },
      { status: 409 }
    );
  }

  if (parsed.data.vendorId) {
    const { data: vendor } = await supabaseAdmin
      .from("vendors")
      .select("id")
      .eq("id", parsed.data.vendorId)
      .eq("organizationId", user.organizationId)
      .maybeSingle();

    if (!vendor) {
      return NextResponse.json({ error: "Unknown supplier" }, { status: 404 });
    }
  }

  const { data: row, error } = await supabaseAdmin
    .from("job_subcontract")
    .insert({
      id: randomUUID(),
      organizationId: user.organizationId,
      productionJobId: params.id,
      vendorId: parsed.data.vendorId ?? null,
      description: parsed.data.description,
      amount: parsed.data.amount,
      status: parsed.data.status,
      invoiceRef: parsed.data.invoiceRef ?? null,
      completedOn: parsed.data.completedOn ?? null,
      createdBy: user.id,
    })
    .select("*, vendor:vendors(name)")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logActivity({
    organizationId: user.organizationId,
    actorId: user.id,
    eventType: "SUBCONTRACT_ADDED",
    entityType: "production_job",
    entityId: params.id,
    metadata: { amount: parsed.data.amount },
  });

  return NextResponse.json(row, { status: 201 });
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production/$id/subcontract")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
