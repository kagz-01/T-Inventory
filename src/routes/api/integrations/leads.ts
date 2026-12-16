import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase";

const integrationLeadSchema = z.object({
  brand: z.string().optional(),
  fullName: z.string().min(1),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  service: z.string().optional(),
  preferredDate: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  message: z.string().optional().nullable(),
});

async function _POST(req: NextRequest) {
  const expectedKey = process.env.INTEGRATION_API_KEY;
  const providedKey = req.headers.get("x-api-key");

  if (!expectedKey || providedKey !== expectedKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = integrationLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  let organizationId = process.env.INTEGRATION_ORG_ID;
  if (!organizationId) {
    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("id")
      .limit(1)
      .maybeSingle();
    organizationId = org?.id;
  }

  if (!organizationId) {
    return NextResponse.json(
      { error: "No target organization configured" },
      { status: 500 }
    );
  }

  const { brand, fullName, phone, email, service, preferredDate, location, message } =
    parsed.data;

  const title = `${service ? `${service} — ` : ""}${fullName}`;
  const descriptionParts = [
    brand ? `Brand: ${brand}` : null,
    phone ? `Phone: ${phone}` : null,
    email ? `Email: ${email}` : null,
    location ? `Location: ${location}` : null,
    preferredDate ? `Preferred Date: ${preferredDate}` : null,
    message ? `Notes: ${message}` : null,
  ].filter(Boolean);

  const { data: task, error } = await supabaseAdmin
    .from("tasks")
    .insert({
      title,
      description: descriptionParts.join("\n"),
      status: "TODO",
      organizationId,
    })
    .select("id")
    .single();

  if (error || !task) {
    return NextResponse.json(
      { error: error?.message || "Failed to create task" },
      { status: 500 }
    );
  }

  return NextResponse.json({ taskId: task.id }, { status: 201 });
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/integrations/leads")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
