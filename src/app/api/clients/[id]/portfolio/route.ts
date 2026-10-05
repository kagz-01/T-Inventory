import { NextResponse } from "next/server";
import { buildClientPortfolioPack, buildPortfolioExport, buildPortfolioRecommendation } from "@/lib/clientLifecycle";
import { requireOrgUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: company } = await supabaseAdmin
    .from("client_companies")
    .select("id, name, industry")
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

  const summary = buildPortfolioRecommendation({
    companyName: company.name,
    industry: company.industry,
    projectCount: projects?.length ?? 0,
    referenceProjects,
    openFollowUps,
    daysSinceLastProject: projects?.[0]?.workCompletedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(projects[0].workCompletedAt).getTime()) / 86400000))
      : 9999,
    lastProjectTitle: projects?.[0]?.title ?? null,
  });

  const pack = buildClientPortfolioPack({
    companyName: company.name,
    industry: company.industry,
    projectCount: projects?.length ?? 0,
    referenceProjects,
    openFollowUps,
    daysSinceLastProject: projects?.[0]?.workCompletedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(projects[0].workCompletedAt).getTime()) / 86400000))
      : 9999,
    lastProjectTitle: projects?.[0]?.title ?? null,
    notes: ["Strong working relationship", "Prompt communication during project delivery"],
    highlightProjects: (projects ?? []).slice(0, 3).map((project) => project.title),
  });

  const exportBrief = buildPortfolioExport({
    companyName: company.name,
    industry: company.industry,
    projectCount: projects?.length ?? 0,
    referenceProjects,
    openFollowUps,
    daysSinceLastProject: projects?.[0]?.workCompletedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(projects[0].workCompletedAt).getTime()) / 86400000))
      : 9999,
    lastProjectTitle: projects?.[0]?.title ?? null,
    notes: ["Strong working relationship", "Prompt communication during project delivery"],
    highlightProjects: (projects ?? []).slice(0, 3).map((project) => project.title),
    keyProofPoints: pack.keyProofPoints,
    recommendedMessage: pack.recommendedMessage,
  });

  return NextResponse.json({
    company,
    projectCount: projects?.length ?? 0,
    referenceProjects,
    openFollowUps,
    recommendation: summary,
    portfolioPack: pack,
    exportBrief,
  });
}
