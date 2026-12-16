import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";

// Public (unauthenticated) — the invite landing page needs to show org context
// ("You've been invited to join Touchline as Employee") before the person signs
// in with Google. Only returns non-sensitive fields.
async function _GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const { data: invite } = await supabaseAdmin.from('invites').select('*').eq('token', params.token).maybeSingle();
  if (!invite) return NextResponse.json({ error: 'Invite not found' }, { status: 404 });
  const { data: org } = await supabaseAdmin.from('organizations').select('name,logoUrl').eq('id', invite.organizationId).maybeSingle();

  const expired = invite.status === 'PENDING' && new Date(invite.expiresAt) < new Date();

  return NextResponse.json({
    email: invite.email,
    role: invite.role,
    status: expired ? 'EXPIRED' : invite.status,
    organizationName: org?.name ?? null,
    organizationLogoUrl: org?.logoUrl ?? null,
  });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/invites/token/$token")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
