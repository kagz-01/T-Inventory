import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { z } from "zod";
import { requireCommercialUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";

const followUpSchema = z.object({
  title: z.string().min(1, "Title is required"),
  notes: z.string().trim().optional().or(z.literal("")),
  status: z.string().default("OPEN"),
  dueAt: z.string().optional().or(z.literal("")),
});

async function _POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const json = await req.json();
  const parsed = followUpSchema.safeParse(json);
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

  const { data: followUp, error } = await supabaseAdmin
    .from("client_follow_ups")
    .insert({
      id: crypto.randomUUID(),
      companyId: params.id,
      organizationId: user.organizationId,
      title: parsed.data.title,
      notes: parsed.data.notes || null,
      status: parsed.data.status || "OPEN",
      dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt).toISOString() : null,
      createdById: user.id,
    })
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(followUp, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/clients/$id/follow-ups")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
