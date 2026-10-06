import { NextResponse } from "next/server";
import { requireCommercialUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";
import { summarizeClientMetrics } from "@/lib/clientMetrics";

export async function GET() {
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
