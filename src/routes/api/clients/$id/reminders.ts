import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { buildReminderPlan } from "@/lib/clientLifecycle";
import { requireCommercialUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";

async function _GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: company } = await supabaseAdmin
    .from("client_companies")
    .select("id, name, isRepeatCustomer")
    .eq("id", params.id)
    .eq("organizationId", user.organizationId)
    .maybeSingle();

  if (!company) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const { data: projects } = await supabaseAdmin
    .from("client_projects")
    .select("id, title, referenceEnabled, workCompletedAt")
    .eq("companyId", params.id)
    .eq("organizationId", user.organizationId)
    .order("workCompletedAt", { ascending: false });

  const { data: followUps } = await supabaseAdmin
    .from("client_follow_ups")
    .select("status")
    .eq("companyId", params.id)
    .eq("organizationId", user.organizationId);

  const referenceProjects = (projects ?? []).filter((project) => Boolean(project.referenceEnabled)).length;
  const openFollowUps = (followUps ?? []).filter((entry) => {
    const status = (entry.status ?? "").toUpperCase();
    return !["DONE", "COMPLETED", "CLOSED"].includes(status);
  }).length;

  const lastProject = projects?.[0];
  const relationshipStage = company.isRepeatCustomer || referenceProjects >= 2 || (projects?.length ?? 0) >= 2
    ? "REPEAT"
    : (projects?.length ?? 0) >= 1
      ? "ACTIVE"
      : "LEAD";

  const plan = buildReminderPlan({
    companyName: company.name,
    relationshipStage,
    daysSinceLastProject: lastProject?.workCompletedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(lastProject.workCompletedAt).getTime()) / 86400000))
      : 9999,
    openFollowUps,
    referenceProjects,
    lastProjectTitle: lastProject?.title ?? null,
  });

  return NextResponse.json({ plan, company, referenceProjects, openFollowUps });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/clients/$id/reminders")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
