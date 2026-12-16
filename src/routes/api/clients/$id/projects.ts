import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { z } from "zod";
import { computeRepeatCustomer } from "@/lib/clientMetrics";
import { requireCommercialUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";

const projectSchema = z.object({
  title: z.string().min(1, "Project title is required"),
  projectType: z.string().default("WORK"),
  location: z.string().trim().optional().or(z.literal("")),
  description: z.string().trim().optional().or(z.literal("")),
  summary: z.string().trim().optional().or(z.literal("")),
  status: z.string().default("COMPLETED"),
  workCompletedAt: z.string().optional().or(z.literal("")),
  referenceEnabled: z.boolean().optional(),
  valueNumeric: z.number().optional(),
  currency: z.string().optional().default("KES"),
  photos: z.array(
    z.object({
      url: z.string().url(),
      caption: z.string().optional(),
      kind: z.string().optional().default("SAMPLE"),
    })
  ).optional(),
});

async function _POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const json = await req.json();
  const parsed = projectSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: company } = await supabaseAdmin
    .from("client_companies")
    .select("id")
    .eq("id", params.id)
    .eq("organizationId", user.organizationId)
    .maybeSingle();

  if (!company) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const projectPayload = {
    companyId: params.id,
    organizationId: user.organizationId,
    title: parsed.data.title,
    projectType: parsed.data.projectType || "WORK",
    location: parsed.data.location || null,
    description: parsed.data.description || null,
    summary: parsed.data.summary || null,
    status: parsed.data.status || "COMPLETED",
    workCompletedAt: parsed.data.workCompletedAt ? new Date(parsed.data.workCompletedAt).toISOString() : null,
    referenceEnabled: Boolean(parsed.data.referenceEnabled ?? true),
    valueNumeric: parsed.data.valueNumeric ?? null,
    currency: parsed.data.currency || "KES",
  };

  const { data: project, error } = await supabaseAdmin
    .from("client_projects")
    .insert(projectPayload)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: companyProjects } = await supabaseAdmin
    .from("client_projects")
    .select("id, referenceEnabled")
    .eq("companyId", params.id)
    .eq("organizationId", user.organizationId);

  const nextRepeatCustomer = computeRepeatCustomer(
    companyProjects?.length ?? 1,
    companyProjects?.filter((entry) => Boolean(entry.referenceEnabled)).length ?? Number(Boolean(projectPayload.referenceEnabled))
  );

  await supabaseAdmin
    .from("client_companies")
    .update({ isRepeatCustomer: nextRepeatCustomer, updatedAt: new Date().toISOString() })
    .eq("id", params.id)
    .eq("organizationId", user.organizationId);

  const photos = Array.isArray(parsed.data.photos) ? parsed.data.photos : [];
  if (photos.length > 0 && project) {
    const photoRows = photos
      .filter((photo) => photo.url)
      .map((photo) => ({
        projectId: project.id,
        organizationId: user.organizationId,
        url: photo.url,
        caption: photo.caption || null,
        kind: photo.kind || "SAMPLE",
      }));

    if (photoRows.length > 0) {
      await supabaseAdmin.from("client_project_photos").insert(photoRows);
    }
  }

  return NextResponse.json({ project, photos }, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/clients/$id/projects")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
