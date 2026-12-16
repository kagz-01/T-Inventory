import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { requireCommercialUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";
import { summarizeClientMetrics } from "@/lib/clientMetrics";

async function _GET() {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const [{ data: companies }, { data: projects }, { data: followUps }] = await Promise.all([
    supabaseAdmin.from("client_companies").select("id, isRepeatCustomer").eq("organizationId", user.organizationId),
    supabaseAdmin
      .from("client_projects")
      .select("companyId, referenceEnabled, workCompletedAt")
      .eq("organizationId", user.organizationId),
    supabaseAdmin
      .from("client_follow_ups")
      .select("status")
      .eq("organizationId", user.organizationId),
  ]);

  const payload = summarizeClientMetrics({
    companies: companies ?? [],
    projects: projects ?? [],
    followUps: followUps ?? [],
  });

  return NextResponse.json(payload);
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/clients/metrics")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
