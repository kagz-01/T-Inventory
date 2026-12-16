/**
 * Lightweight Web-standard compatibility helpers for Next.js API route handlers
 * running inside TanStack Start server routes.
 */
export class CompatRequest extends Request {
  readonly nextUrl: URL;

  constructor(request: Request) {
    super(request);
    this.nextUrl = new URL(request.url);
  }
}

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
  return request instanceof CompatRequest ? request : new CompatRequest(request);
}
