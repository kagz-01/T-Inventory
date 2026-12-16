import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { requireCommercialUser } from "@/lib/permissions";
import { closeJobCosting } from "@/lib/jobCostingService";
import { logActivity } from "@/lib/activity";

// Closing a job freezes its cost and margin onto the row. Refused while any
// material line is still uncosted — the whole point of this is that a signed
// job record can be trusted later.
async function _POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const result = await closeJobCosting(user.organizationId, params.id, user.id);

  if (!result.ok) {
    const status = result.reason === "Job not found" ? 404 : 409;
    return NextResponse.json({ error: result.reason }, { status });
  }

  await logActivity({
    organizationId: user.organizationId,
    actorId: user.id,
    eventType: "JOB_COSTED",
    entityType: "production_job",
    entityId: params.id,
    metadata: {
      totalJobCost: result.totals.totalJobCost,
      grossMarginAmount: result.totals.grossMarginAmount,
    },
  });

  return NextResponse.json({ closed: true, totals: result.totals });
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production/$id/close")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
