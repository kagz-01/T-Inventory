import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgUser } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase";

const followUpSchema = z.object({
  title: z.string().min(1, "Title is required"),
  notes: z.string().trim().optional().or(z.literal("")),
  status: z.string().default("OPEN"),
  dueAt: z.string().optional().or(z.literal("")),
});

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
