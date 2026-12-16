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

async function _GET() {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { data: companies } = await supabaseAdmin
    .from("client_companies")
    .select("*")
    .eq("organizationId", user.organizationId)
    .order("updatedAt", { ascending: false });

  const items = companies ?? [];

  for (const company of items) {
    const { data: companyProjects } = await supabaseAdmin
      .from("client_projects")
      .select("id, referenceEnabled")
      .eq("companyId", company.id)
      .eq("organizationId", user.organizationId);

    const projectCount = companyProjects?.length ?? 0;
    const referenceCount = companyProjects?.filter((project) => Boolean(project.referenceEnabled)).length ?? 0;
    const nextRepeatCustomer = computeRepeatCustomer(projectCount, referenceCount);

    if (company.isRepeatCustomer !== nextRepeatCustomer) {
      await supabaseAdmin
        .from("client_companies")
        .update({ isRepeatCustomer: nextRepeatCustomer, updatedAt: new Date().toISOString() })
        .eq("id", company.id)
        .eq("organizationId", user.organizationId);
    }

    (company as any).isRepeatCustomer = nextRepeatCustomer;
    (company as any).projectCount = projectCount;
  }

  return NextResponse.json(items);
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

  const payload = {
    ...parsed.data,
    organizationId: user.organizationId,
    isRepeatCustomer: Boolean(parsed.data.isRepeatCustomer),
    contactName: parsed.data.contactName || null,
    phone: parsed.data.phone || null,
    email: parsed.data.email || null,
    location: parsed.data.location || null,
    industry: parsed.data.industry || null,
    website: parsed.data.website || null,
    notes: parsed.data.notes || null,
  };

  const { data: company, error } = await supabaseAdmin
    .from("client_companies")
    .insert(payload)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(company, { status: 201 });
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
