import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { randomUUID } from "crypto";
import { z } from "zod";

const bodySchema = z.object({
  // Null userId sets the default for the role; a userId sets that person's rate.
  userId: z.string().nullable().optional(),
  role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]).optional(),
  hourlyRate: z.number().positive().max(100000),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  note: z.string().trim().max(200).optional(),
});

// Setting a new rate closes off the previous one rather than overwriting it, so
// jobs worked last month keep costing at last month's rate.
async function _POST(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { userId, role, hourlyRate } = parsed.data;
  if (!userId && !role) {
    return NextResponse.json(
      { error: "Provide a userId or a role" },
      { status: 400 }
    );
  }

  if (userId) {
    const { data: person } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("id", userId)
      .eq("organizationId", user.organizationId)
      .maybeSingle();

    if (!person) {
      return NextResponse.json({ error: "Unknown team member" }, { status: 404 });
    }
  }

  const effectiveFrom = parsed.data.effectiveFrom ?? new Date().toISOString().split("T")[0];

  // Close the currently active rate for this person/role.
  const existingQuery = supabaseAdmin
    .from("labour_rates")
    .select("id")
    .eq("organizationId", user.organizationId)
    .is("effectiveTo", null);

  const existing = userId
    ? await existingQuery.eq("userId", userId)
    : await existingQuery.is("userId", null).eq("role", role!);

  for (const row of existing.data ?? []) {
    await supabaseAdmin
      .from("labour_rates")
      .update({ effectiveTo: effectiveFrom })
      .eq("id", (row as any).id);
  }

  const { data: rate, error } = await supabaseAdmin
    .from("labour_rates")
    .insert({
      id: randomUUID(),
      organizationId: user.organizationId,
      userId: userId ?? null,
      role: userId ? null : role,
      hourlyRate,
      effectiveFrom,
      note: parsed.data.note ?? null,
      createdBy: user.id,
    })
    .select("*")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(rate, { status: 201 });
}

async function _GET(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { searchParams } = new URL(req.url);
  const personId = searchParams.get("userId");

  let q = supabaseAdmin
    .from("labour_rates")
    .select("*, assignee:users(id, name)")
    .eq("organizationId", user.organizationId)
    .order("effectiveFrom", { ascending: false });

  if (personId) q = q.eq("userId", personId);

  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(data ?? []);
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/labour-rates")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
