import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { logActivity } from "@/lib/activity";
import { randomUUID } from "crypto";
import { z } from "zod";

const bodySchema = z.object({
  description: z.string().trim().min(1).max(240),
  amount: z.number(),
  // BILLED lands on the customer's invoice. ABSORBED is our cost and must never
  // appear on their document. INTERNAL is neither side of the ledger.
  treatment: z.enum(["BILLED", "ABSORBED", "INTERNAL"]).default("BILLED"),
  sortOrder: z.number().int().optional(),
});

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
    .select("id, costedAt")
    .eq("id", params.id)
    .eq("organizationId", user.organizationId)
    .maybeSingle();

  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (job.costedAt) {
    return NextResponse.json(
      { error: "This job is closed. Reopen it before adding charges." },
      { status: 409 }
    );
  }

  const { data: row, error } = await supabaseAdmin
    .from("job_charges")
    .insert({
      id: randomUUID(),
      organizationId: user.organizationId,
      productionJobId: params.id,
      description: parsed.data.description,
      amount: parsed.data.amount,
      treatment: parsed.data.treatment,
      sortOrder: parsed.data.sortOrder ?? 0,
    })
    .select("*")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logActivity({
    organizationId: user.organizationId,
    actorId: user.id,
    eventType: "CHARGE_ADDED",
    entityType: "production_job",
    entityId: params.id,
    metadata: { amount: parsed.data.amount, treatment: parsed.data.treatment },
  });

  return NextResponse.json(row, { status: 201 });
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production/$id/charges")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
