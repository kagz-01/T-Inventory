import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { z } from "zod";
import { requireCommercialUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";

const noteSchema = z.object({
  body: z.string().min(1, "Note body is required"),
  category: z.string().default("GENERAL"),
});

async function _POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const json = await req.json();
  const parsed = noteSchema.safeParse(json);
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

  const { data: note, error } = await supabaseAdmin
    .from("client_notes")
    .insert({
      id: crypto.randomUUID(),
      companyId: params.id,
      organizationId: user.organizationId,
      authorId: user.id,
      body: parsed.data.body,
      category: parsed.data.category || "GENERAL",
    })
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(note, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/clients/$id/notes")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
