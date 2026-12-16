import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";

async function _GET(req: NextRequest) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const entityType = searchParams.get("entityType") || undefined;

  let q = supabaseAdmin
    .from("activity_events")
    .select("*, actor:users(id, name, image)")
    .eq("organizationId", user.organizationId)
    .order("createdAt", { ascending: false })
    .limit(limit);

  if (entityType) q = q.eq("entityType", entityType);

  const { data: events } = await q;
  return NextResponse.json(events ?? []);
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/activity")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
