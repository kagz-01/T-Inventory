import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";
import { taskSchema } from "@/lib/validation";
import { logTaskEvent } from "@/lib/taskEvents";
import { Role } from "@/types/dbEnums";

function normalizeTask(row: any) {
  return {
    id: row.id,
    title: row.title,
    materialId: row.materialid,
    quantityNeeded: row.quantityneeded,
    status: row.status,
    priority: row.priority,
    projectId: row.projectid ?? null,
    vendorId: row.vendorid ?? null,
    quotedPrice: row.quotedprice ?? null,
    brandingVendorId: row.brandingvendorid ?? null,
    brandingMethod: row.brandingmethod ?? null,
    brandingCost: row.brandingcost ?? null,
    artworkUrl: row.artworkurl ?? null,
    assignedToId: row.assignedtoid ?? null,
    createdById: row.createdbyid,
    lastActivityAt: row.lastactivityat,
    createdAt: row.createdat,
    updatedAt: row.updatedat,
    organizationId: row.organizationid,
    material: row.material ?? null,
    vendor: row.vendor ?? null,
    assignedTo: row.assignedTo ?? null,
    createdBy: row.createdBy ?? null,
    project: row.project ?? null,
    photos: row.photos ?? [],
    _count: row._count ?? { events: 0, comments: 0 },
  };
}

async function _GET(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const assignedToId = searchParams.get("assignedToId") || undefined;
  const projectId = searchParams.get("projectId") || undefined;
  const mine = searchParams.get("mine") === "true";

  let query = supabaseAdmin
    .from("sourcing_tasks")
    .select("*")
    .eq("organizationid", user.organizationId);
  if (status) query = query.eq("status", status);
  if (projectId) query = query.eq("projectid", projectId);
  if (mine || user.role === Role.EMPLOYEE) query = query.eq("assignedtoid", user.id);
  else if (assignedToId) query = query.eq("assignedtoid", assignedToId);

  const { data: tasks } = await query
    .order("priority", { ascending: false })
    .order("lastactivityat", { ascending: false });

  const list = tasks ?? [];
  const enriched = [];
  for (const t of list) {
    if (t.materialid) {
      const { data: m } = await supabaseAdmin.from("materials").select("id,name,unit").eq("id", t.materialid).maybeSingle();
      (t as any).material = m ?? null;
    }
    if (t.vendorid) {
      const { data: v } = await supabaseAdmin.from("vendors").select("id,name").eq("id", t.vendorid).maybeSingle();
      (t as any).vendor = v ?? null;
    }
    if (t.assignedtoid) {
      const { data: a } = await supabaseAdmin.from("users").select("id,name,image").eq("id", t.assignedtoid).maybeSingle();
      (t as any).assignedTo = a ?? null;
    }
    if (t.createdbyid) {
      const { data: c } = await supabaseAdmin.from("users").select("id,name").eq("id", t.createdbyid).maybeSingle();
      (t as any).createdBy = c ?? null;
    }
    if (t.projectid) {
      const { data: p } = await supabaseAdmin.from("projects").select("id,name").eq("id", t.projectid).maybeSingle();
      (t as any).project = p ?? null;
    }
    const { data: photos } = await supabaseAdmin
      .from("task_photos")
      .select("*")
      .eq("taskid", t.id)
      .order("createdat", { ascending: false })
      .limit(1);
    (t as any).photos = photos ?? [];
    const { count: eventsCount } = await supabaseAdmin
      .from("task_events")
      .select("id", { count: "exact", head: true })
      .eq("taskid", t.id);
    const { count: commentsCount } = await supabaseAdmin
      .from("task_comments")
      .select("id", { count: "exact", head: true })
      .eq("taskid", t.id);
    (t as any)._count = { events: eventsCount ?? 0, comments: commentsCount ?? 0 };
    enriched.push(normalizeTask(t));
  }

  return NextResponse.json(enriched);
}

async function _POST(req: NextRequest) {
  const user = await requireOrgUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = taskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const { data: material } = await supabaseAdmin.from("materials").select("*").eq("id", d.materialId).maybeSingle();
  if (!material || material.organizationid !== user.organizationId) {
    return NextResponse.json({ error: "Material not found" }, { status: 404 });
  }
  if (d.projectId) {
    const { data: project } = await supabaseAdmin.from("projects").select("*").eq("id", d.projectId).maybeSingle();
    if (!project || project.organizationid !== user.organizationId) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
  }
  if (d.assignedToId) {
    const { data: assignee } = await supabaseAdmin.from("users").select("*").eq("id", d.assignedToId).maybeSingle();
    if (!assignee || assignee.organizationid !== user.organizationId) {
      return NextResponse.json({ error: "Assignee not found" }, { status: 404 });
    }
  }

  const { data: task, error } = await supabaseAdmin
    .from("sourcing_tasks")
    .insert({
      title: d.title,
      materialid: d.materialId,
      quantityneeded: d.quantityNeeded,
      priority: d.priority ?? "NORMAL",
      projectid: d.projectId ?? null,
      assignedtoid: d.assignedToId ?? null,
      organizationid: user.organizationId,
      status: d.assignedToId ? "ASSIGNED" : "PENDING",
      createdbyid: user.id,
    })
    .select()
    .maybeSingle();

  if (error || !task) {
    return NextResponse.json({ error: error?.message || "Failed to create task" }, { status: 500 });
  }

  await logTaskEvent({
    taskId: task.id,
    actorId: user.id,
    type: "CREATED",
    note: d.assignedToId ? "Task created and assigned" : "Task created",
  });
  if (d.assignedToId) {
    await logTaskEvent({ taskId: task.id, actorId: user.id, type: "ASSIGNED", toValue: d.assignedToId });
  }

  return NextResponse.json(normalizeTask(task), { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/tasks")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
