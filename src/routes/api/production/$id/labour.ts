import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";
import { resolveLabourRate } from "@/lib/labourRates";
import { logActivity } from "@/lib/activity";
import { randomUUID } from "crypto";
import { z } from "zod";
import { Role } from "@/types/dbEnums";

const bodySchema = z.object({
  workedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "workedOn must be YYYY-MM-DD"),
  hours: z.number().positive().max(24, "A single entry cannot exceed 24 hours"),
  description: z.string().trim().max(240).optional(),
  jobSessionId: z.string().optional(),
  // Employees may only log for themselves; managers can log for anyone.
  userId: z.string().optional(),
});

// The one employee-writable path in job costing. An employee records the hours
// they actually worked; a manager records it for them. Nobody can book labour
// against someone else without being a manager, and nobody can invent a rate —
// the rate comes from the rate card, so a job's labour cost cannot be set by
// whoever is doing the typing.
async function _POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const targetUserId = parsed.data.userId || user.id;
  if (targetUserId !== user.id && user.role === Role.EMPLOYEE) {
    return NextResponse.json(
      { error: "You can only log your own hours" },
      { status: 403 }
    );
  }

  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .select("id, title, costedAt")
    .eq("id", params.id)
    .eq("organizationId", user.organizationId)
    .maybeSingle();

  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (job.costedAt) {
    return NextResponse.json(
      { error: "This job is closed. Reopen it before changing labour." },
      { status: 409 }
    );
  }

  // Confirm the person being paid is in this org.
  const { data: assignee } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("id", targetUserId)
    .eq("organizationId", user.organizationId)
    .maybeSingle();

  if (!assignee) {
    return NextResponse.json({ error: "Unknown team member" }, { status: 404 });
  }

  const rate = await resolveLabourRate(user.organizationId, targetUserId);
  if (rate === null) {
    return NextResponse.json(
      {
        error:
          "No hourly rate is set for this person. Add a rate first, otherwise the job's labour cost will be recorded as zero.",
      },
      { status: 400 }
    );
  }

  const { data: entry, error } = await supabaseAdmin
    .from("job_labour")
    .insert({
      id: randomUUID(),
      organizationId: user.organizationId,
      productionJobId: params.id,
      userId: targetUserId,
      workedOn: parsed.data.workedOn,
      hours: parsed.data.hours,
      hourlyRate: rate,
      description: parsed.data.description ?? null,
      jobSessionId: parsed.data.jobSessionId ?? null,
      createdBy: user.id,
    })
    .select("*, assignee:users(id, name)")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logActivity({
    organizationId: user.organizationId,
    actorId: user.id,
    eventType: "LABOUR_LOGGED",
    entityType: "production_job",
    entityId: params.id,
    metadata: { hours: parsed.data.hours, workedOn: parsed.data.workedOn },
  });

  return NextResponse.json(entry, { status: 201 });
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production/$id/labour")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
