import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth-server";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          return await auth.handler(request);
        } catch (err) {
          console.error("[auth GET]", err);
          return Response.json(
            { error: err instanceof Error ? err.message : String(err) },
            { status: 500 }
          );
        }
      },
      POST: async ({ request }) => {
        try {
          return await auth.handler(request);
        } catch (err) {
          console.error("[auth POST]", err);
          return Response.json(
            { error: err instanceof Error ? err.message : String(err) },
            { status: 500 }
          );
        }
      },
    },
  },
});
