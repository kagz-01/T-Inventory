import { createFileRoute } from "@tanstack/react-router";
import { getSessionFromRequest } from "@/lib/auth-server";

export const Route = createFileRoute("/api/auth/me")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const session = await getSessionFromRequest(request);
        if (!session) {
          return Response.json({ user: null }, { status: 401 });
        }
        return Response.json(session);
      },
    },
  },
});
