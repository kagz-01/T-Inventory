import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";
import { Role } from "@/types/dbEnums";

function normalizeLead(row: any) {
  return {
    id: row.id,
    organizationId: row.organizationid,
    fullName: row.fullname,
    email: row.email,
    phone: row.phone,
    brand: row.brand,
    service: row.service,
    location: row.location,
    message: row.message,
    preferredDate: row.preferreddate,
    status: row.status,
    convertedTaskId: row.convertedtaskid,
    convertedAt: row.convertedat,
    createdAt: row.createdat,
    updatedAt: row.updatedat,
  };
}

async function _GET(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === Role.EMPLOYEE) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;

  let query = supabaseAdmin
    .from("leads")
    .select("*")
    .eq("organizationid", user.organizationId)
    .order("createdat", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data: leads } = await query;
  return NextResponse.json((leads ?? []).map(normalizeLead));
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/leads")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
