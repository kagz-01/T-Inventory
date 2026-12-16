import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";
import { loadJobCosting } from "@/lib/jobCostingService";
import {
  buildCustomerInvoice,
  buildInternalJobRecord,
  type ChargeLine,
} from "@/lib/jobCosting";
import { logActivity } from "@/lib/activity";
import { randomUUID } from "crypto";
import { z } from "zod";

const bodySchema = z.object({
  productionJobId: z.string().min(1),
  // INVOICE is customer-facing. JOB_RECORD is internal and carries cost.
  kind: z.enum(["INVOICE", "JOB_RECORD"]),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  vatRate: z.number().min(0).max(100).optional(),
});

function nextDocumentNumber(
  existing: string[],
  prefix: string,
  year: number
): string {
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let max = 0;
  for (const value of existing) {
    const match = value.match(pattern);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${year}-${String(max + 1).padStart(4, "0")}`;
}

// Issuing a document freezes a full snapshot of what was printed. A re-print
// must reproduce the original exactly, so nothing is recomputed from rows that
// may have changed since — which is why the snapshot is stored rather than
// re-derived on read.
async function _POST(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const detail = await loadJobCosting(user.organizationId, parsed.data.productionJobId, {
    id: user.id,
    role: user.role,
  });

  if (!detail) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const { data: org } = await supabaseAdmin
    .from("organizations")
    .select("taxPin, legalName, vatRegistered")
    .eq("id", user.organizationId)
    .maybeSingle();

  if (!org?.taxPin) {
    return NextResponse.json(
      {
        error:
          "This organization has no KRA PIN set. A tax invoice without a PIN is not valid — set it in Settings first.",
      },
      { status: 400 }
    );
  }

  const today = new Date().toISOString().split("T")[0];
  const year = new Date().getFullYear();
  const prefix = parsed.data.kind === "INVOICE" ? "INV" : "REC";

  const { data: siblings } = await supabaseAdmin
    .from("job_documents")
    .select("documentNumber")
    .eq("organizationId", user.organizationId);

  const documentNumber = nextDocumentNumber(
    (siblings ?? []).map((row: any) => row.documentNumber),
    prefix,
    year
  );

  let snapshot: unknown;
  let totalAmount: number;

  if (parsed.data.kind === "INVOICE") {
    // Invoice lines come from what was quoted on the order, never from the
    // material issue list. Cost is never a price.
    const itemLines =
      detail.orderItems.length > 0
        ? detail.orderItems.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice ?? 0,
          }))
        : [
            {
              description: detail.job.title,
              quantity: 1,
              unitPrice: detail.totals.quotedAmount,
            },
          ];

    const invoice = buildCustomerInvoice({
      documentNumber,
      customerName: detail.customer?.name ?? detail.order?.customerName ?? "Customer",
      jobTitle: detail.job.title,
      issuedOn: today,
      dueOn: parsed.data.dueOn ?? null,
      deliveryAddress: null,
      itemLines,
      billedCharges: detail.charges.map((c) => ({
        description: c.description,
        amount: c.amount,
        treatment: c.treatment as ChargeLine["treatment"],
      })),
      vatRate: org.vatRegistered ? (parsed.data.vatRate ?? 16) : 0,
    });

    snapshot = invoice;
    totalAmount = invoice.total;
  } else {
    const record = buildInternalJobRecord({
      documentNumber,
      jobTitle: detail.job.title,
      customerName: detail.customer?.name ?? detail.order?.customerName ?? "Customer",
      costedOn: today,
      materials: detail.materials,
      labour: detail.labour,
      subcontract: detail.subcontract,
      quotedAmount: detail.totals.quotedAmount,
    });
    snapshot = record;
    totalAmount = record.totals.totalJobCost;
  }

  const { data: document, error } = await supabaseAdmin
    .from("job_documents")
    .insert({
      id: randomUUID(),
      organizationId: user.organizationId,
      productionJobId: parsed.data.productionJobId,
      documentNumber,
      customerFacing: parsed.data.kind === "INVOICE",
      snapshot,
      totalAmount,
      issuedTo: detail.customer?.name ?? detail.order?.customerName ?? null,
      issuedBy: user.id,
    })
    .select("id, documentNumber, customerFacing, totalAmount, issuedAt")
    .maybeSingle();

  if (error) {
    // Almost always a document-number collision from two concurrent issues. The
    // unique constraint caught it rather than minting a duplicate number.
    return NextResponse.json(
      { error: "Could not allocate a document number. Try again." },
      { status: 409 }
    );
  }

  await logActivity({
    organizationId: user.organizationId,
    actorId: user.id,
    eventType: parsed.data.kind === "INVOICE" ? "INVOICE_ISSUED" : "JOB_RECORD_ISSUED",
    entityType: "production_job",
    entityId: parsed.data.productionJobId,
    metadata: { documentNumber, totalAmount },
  });

  return NextResponse.json(document, { status: 201 });
}
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/documents")({
  server: {
    handlers: {
      POST: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_POST as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
