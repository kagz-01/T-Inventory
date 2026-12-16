/**
 * Lightweight Web-standard compatibility helpers for Next.js API route handlers
 * running inside TanStack Start server routes.
 */
export type CompatRequest = Request & { nextUrl: URL };

export const CompatResponse = {
  json(body: unknown, init?: ResponseInit) {
    return Response.json(body, init);
  },
  redirect(url: string | URL, status = 302) {
    return Response.redirect(url.toString(), status);
  },
  next() {
    return new Response(null, { status: 200 });
  },
};

export function toCompatRequest(request: Request): CompatRequest {
  const req = request as CompatRequest;
  if (!req.nextUrl) {
    Object.defineProperty(req, "nextUrl", {
      value: new URL(request.url),
      writable: false,
      configurable: true,
    });
  }
  return req;
}
