import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";

async function _PATCH(req: NextRequest, { params }: { params: { id: string; stepId: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const body = await req.json();
  const updateData: any = { ...body, updatedAt: new Date().toISOString() };

  if (body.status === "COMPLETED") {
    updateData.completedAt = new Date().toISOString();
  }

  const { data: step } = await supabaseAdmin
    .from("production_steps")
    .update(updateData)
    .eq("id", params.stepId)
    .eq("organizationId", user.organizationId)
    .select("*, assignedTo:users(id, name)")
    .maybeSingle();

  return NextResponse.json(step);
}

async function _DELETE(_req: NextRequest, { params }: { params: { id: string; stepId: string } }) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  await supabaseAdmin
    .from("production_steps")
    .delete()
    .eq("id", params.stepId)
    .eq("organizationId", user.organizationId);

  return NextResponse.json({ success: true });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production/$id/steps/$stepId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_PATCH as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      DELETE: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_DELETE as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
