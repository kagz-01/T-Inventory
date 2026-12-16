import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";
import { Role } from "@/types/dbEnums";

async function _GET(req: NextRequest) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === Role.EMPLOYEE) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined; // new | contacted | converted | closed

  let query = supabaseAdmin.from('leads').select('*').eq('organizationId', user.organizationId).order('createdAt', { ascending: false });
  if (status) query = query.eq('status', status);
  const { data: leads } = await query;
  return NextResponse.json(leads ?? []);
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/leads")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
