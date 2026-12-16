import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { requireOrgUser } from "@/lib/permissions";
import { loadJobCosting } from "@/lib/jobCostingService";
import { Role } from "@/types/dbEnums";

// Available to every signed-in org member, but employees receive a stripped
// payload: their own hours and the job status, never cost or margin.
async function _GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const detail = await loadJobCosting(user.organizationId, params.id, {
    id: user.id,
    role: user.role,
  });

  if (!detail) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (user.role === Role.EMPLOYEE) {
    return NextResponse.json({ employeeView: detail.employeeView });
  }

  return NextResponse.json(detail);
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/production/$id/costing")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
