import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireOrgUser } from "@/lib/permissions";
import { commentSchema } from "@/lib/validation";
import { logTaskEvent } from "@/lib/taskEvents";

async function _POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await requireOrgUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: task } = await supabaseAdmin.from('sourcing_tasks').select('*').eq('id', params.id).maybeSingle();
  if (!task || task.organizationId !== user.organizationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { data: comment } = await supabaseAdmin.from('task_comments').insert({ taskId: params.id, authorId: user.id, body: parsed.data.body }).select().maybeSingle();

  await logTaskEvent({
    taskId: params.id,
    actorId: user.id,
    type: "COMMENT_ADDED",
  });

  return NextResponse.json(comment, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/tasks/$id/comments")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
