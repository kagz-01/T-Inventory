import { NextResponse } from "next/server";
import { buildClientPortfolioSummary } from "@/lib/clientLifecycle";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: company, error: companyError } = await supabaseAdmin
    .from("client_companies")
    .select("*")
    .eq("id", params.id)
    .eq("organizationId", user.organizationId)
    .maybeSingle();

  if (companyError) {
    return NextResponse.json({ error: companyError.message }, { status: 500 });
  }

  if (!company) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const { data: projects } = await supabaseAdmin
    .from("client_projects")
    .select("*")
    .eq("companyId", params.id)
    .eq("organizationId", user.organizationId)
    .order("workCompletedAt", { ascending: false });

  const { data: notes } = await supabaseAdmin
    .from("client_notes")
    .select("*")
    .eq("companyId", params.id)
    .eq("organizationId", user.organizationId)
    .order("createdAt", { ascending: false });

  const { data: followUps } = await supabaseAdmin
    .from("client_follow_ups")
    .select("*")
    .eq("companyId", params.id)
    .eq("organizationId", user.organizationId)
    .order("dueAt", { ascending: true, nullsFirst: false });

  const safeProjects = projects ?? [];

  for (const project of safeProjects) {
    const { data: photos } = await supabaseAdmin
      .from("client_project_photos")
      .select("*")
      .eq("projectId", project.id)
      .eq("organizationId", user.organizationId)
      .order("createdAt", { ascending: false });

    (project as any).photos = photos ?? [];
  }

  const referenceProjects = safeProjects.filter((project) => Boolean(project.referenceEnabled)).length;
  const lastProject = safeProjects[0];
  const daysSinceLastProject = lastProject?.workCompletedAt
    ? Math.max(0, Math.floor((Date.now() - new Date(lastProject.workCompletedAt).getTime()) / 86400000))
    : 9999;
  const openFollowUps = (followUps ?? []).filter((entry) => {
    const status = (entry.status ?? "").toUpperCase();
    return !["DONE", "COMPLETED", "CLOSED"].includes(status);
  }).length;

  const lifecycle = buildClientPortfolioSummary({
    projectCount: safeProjects.length,
    referenceProjects,
    openFollowUps,
    daysSinceLastProject,
    lastProjectTitle: lastProject?.title ?? null,
  });

  return NextResponse.json({
    company,
    projects: safeProjects,
    notes: notes ?? [],
    followUps: followUps ?? [],
    lifecycle,
  });
}
