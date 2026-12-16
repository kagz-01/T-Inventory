import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";

async function _GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: member } = await supabaseAdmin
    .from("users")
    .select("id, organizationId")
    .eq("id", params.id)
    .maybeSingle();

  if (!member || member.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: events } = await supabaseAdmin
    .from("activity_events")
    .select("*")
    .eq("actorId", params.id)
    .eq("organizationId", user.organizationId)
    .order("createdAt", { ascending: false })
    .limit(50);

  return NextResponse.json(events ?? []);
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/employees/$id/activity")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
