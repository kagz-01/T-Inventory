import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { z } from "zod";
import { computeRepeatCustomer } from "@/lib/clientMetrics";
import { requireCommercialUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";

const companySchema = z.object({
  name: z.string().min(1, "Company name is required"),
  contactName: z.string().trim().optional().or(z.literal("")),
  phone: z.string().trim().optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  location: z.string().trim().optional().or(z.literal("")),
  industry: z.string().trim().optional().or(z.literal("")),
  website: z.string().trim().url().optional().or(z.literal("")),
  notes: z.string().trim().optional().or(z.literal("")),
  isRepeatCustomer: z.boolean().optional(),
});

function normalizeCompany(row: any, projectCount?: number) {
  return {
    id: row.id,
    name: row.name,
    contactName: row.contactname ?? null,
    phone: row.phone ?? null,
    email: row.email ?? null,
    location: row.location ?? null,
    industry: row.industry ?? null,
    website: row.website ?? null,
    notes: row.notes ?? null,
    isRepeatCustomer: row.isrepeatcustomer ?? row.isRepeatCustomer ?? false,
    projectCount: projectCount ?? row.projectCount ?? 0,
    updatedAt: row.updatedat,
    createdAt: row.createdat,
  };
}

async function _GET() {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: companies } = await supabaseAdmin
    .from("client_companies")
    .select("*")
    .eq("organizationid", user.organizationId)
    .order("updatedat", { ascending: false });

  const items = companies ?? [];
  const normalized = [];

  for (const company of items) {
    const { data: companyProjects } = await supabaseAdmin
      .from("client_projects")
      .select("id, referenceenabled")
      .eq("companyid", company.id)
      .eq("organizationid", user.organizationId);

    const projectCount = companyProjects?.length ?? 0;
    const referenceCount =
      companyProjects?.filter((project: any) => Boolean(project.referenceenabled)).length ?? 0;
    const nextRepeatCustomer = computeRepeatCustomer(projectCount, referenceCount);

    if (company.isrepeatcustomer !== nextRepeatCustomer) {
      await supabaseAdmin
        .from("client_companies")
        .update({ isrepeatcustomer: nextRepeatCustomer, updatedat: new Date().toISOString() })
        .eq("id", company.id)
        .eq("organizationid", user.organizationId);
    }

    (company as any).isrepeatcustomer = nextRepeatCustomer;
    normalized.push(normalizeCompany(company, projectCount));
  }

  return NextResponse.json(normalized);
}

async function _POST(req: Request) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const json = await req.json();
  const parsed = companySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const { data: company, error } = await supabaseAdmin
    .from("client_companies")
    .insert({
      name: d.name,
      organizationid: user.organizationId,
      isrepeatcustomer: Boolean(d.isRepeatCustomer),
      contactname: d.contactName || null,
      phone: d.phone || null,
      email: d.email || null,
      location: d.location || null,
      industry: d.industry || null,
      website: d.website || null,
      notes: d.notes || null,
    })
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(company ? normalizeCompany(company, 0) : null, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/clients")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
