import { NextRequest, NextResponse } from "next/server";
import { requireOrgUser } from "@/lib/permissions";
import { loadJobCosting } from "@/lib/jobCostingService";
import { Role } from "@/types/dbEnums";

// Available to every signed-in org member, but employees receive a stripped
// payload: their own hours and the job status, never cost or margin.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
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