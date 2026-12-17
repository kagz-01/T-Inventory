import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";
import { z } from "zod";

const projectSchema = z.object({
  name: z.string().min(1),
  clientName: z.string().optional(),
  description: z.string().optional(),
});

function normalizeProject(row: any, totalTasks = 0, completedTasks = 0) {
  return {
    id: row.id,
    name: row.name,
    clientName: row.clientname ?? null,
    description: row.description ?? null,
    status: row.status,
    createdAt: row.createdat,
    totalTasks,
    completedTasks,
  };
}

async function _GET(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: projects } = await supabaseAdmin
    .from("projects")
    .select("*")
    .eq("organizationid", user.organizationId)
    .order("createdat", { ascending: false });

  const list = projects ?? [];
  const normalized = [];
  for (const p of list) {
    const { data: tasks } = await supabaseAdmin
      .from("sourcing_tasks")
      .select("id,status")
      .eq("projectid", p.id);
    const tlist = tasks ?? [];
    normalized.push(
      normalizeProject(
        p,
        tlist.length,
        tlist.filter((t: any) => t.status === "DISTRIBUTED").length
      )
    );
  }
  return NextResponse.json(normalized);
}

async function _POST(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = projectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: project, error } = await supabaseAdmin
    .from("projects")
    .insert({
      name: parsed.data.name,
      clientname: parsed.data.clientName ?? null,
      description: parsed.data.description ?? null,
      organizationid: user.organizationId,
    })
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(project ? normalizeProject(project) : null, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/projects")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
