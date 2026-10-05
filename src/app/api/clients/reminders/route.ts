import { NextResponse } from "next/server";
import { buildReminderQueue, type RelationshipStage } from "@/lib/clientLifecycle";
import { requireOrgUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [{ data: companies }, { data: projects }, { data: followUps }] = await Promise.all([
    supabaseAdmin
      .from("client_companies")
      .select("id, name, isRepeatCustomer")
      .eq("organizationId", user.organizationId),
    supabaseAdmin
      .from("client_projects")
      .select("companyId, title, referenceEnabled, workCompletedAt")
      .eq("organizationId", user.organizationId)
      .order("workCompletedAt", { ascending: false }),
    supabaseAdmin
      .from("client_follow_ups")
      .select("companyId, status, dueAt")
      .eq("organizationId", user.organizationId),
  ]);

  const companyMap = new Map((companies ?? []).map((company) => [company.id, company]));
  const projectsMap = new Map<string, Array<any>>();
  for (const project of projects ?? []) {
    const key = project.companyId;
    if (!projectsMap.has(key)) projectsMap.set(key, []);
    projectsMap.get(key)!.push(project);
  }

  const queued: Array<{
    companyName: string;
    relationshipStage: RelationshipStage;
    daysSinceLastProject: number;
    openFollowUps: number;
    referenceProjects: number;
    lastProjectTitle: string | null;
    dueAt: string | null;
  }> = (companies ?? []).map((company) => {
    const currentProjects = projectsMap.get(company.id) ?? [];
    const referenceProjects = currentProjects.filter((project) => Boolean(project.referenceEnabled)).length;
    const openFollowUps = (followUps ?? []).filter((entry) => entry.companyId === company.id && !["DONE", "COMPLETED", "CLOSED"].includes((entry.status ?? "").toUpperCase())).length;
    const lastProject = currentProjects[0];
    const relationshipStage: RelationshipStage = company.isRepeatCustomer || referenceProjects >= 2 || currentProjects.length >= 2
      ? "REPEAT"
      : currentProjects.length >= 1
        ? "ACTIVE"
        : "LEAD";

    return {
      companyName: company.name,
      relationshipStage,
      daysSinceLastProject: lastProject?.workCompletedAt
        ? Math.max(0, Math.floor((Date.now() - new Date(lastProject.workCompletedAt).getTime()) / 86400000))
        : 9999,
      openFollowUps,
      referenceProjects,
      lastProjectTitle: lastProject?.title ?? null,
      dueAt: (followUps ?? []).find((entry) => entry.companyId === company.id && entry.dueAt)?.dueAt ?? null,
    };
  });

  return NextResponse.json({ queue: buildReminderQueue(queued) });
}
