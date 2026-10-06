export type MaterialLine = {
  description?: string | null;
  quantityUsed: number;
  unitCost: number | null;
};

export type LabourLine = {
  workedOn: string;
  hours: number;
  hourlyRate: number;
  description?: string | null;
  userName?: string | null;
};

export type SubcontractLine = {
  description: string;
  amount: number;
};

export type ChargeLine = {
  description: string;
  amount: number;
  // Charged to the customer, absorbed by us, or internal only.
  treatment: "BILLED" | "ABSORBED" | "INTERNAL";
};

export type JobCostInput = {
  quotedAmount: number | null;
  materials: MaterialLine[];
  labour: LabourLine[];
  subcontract: SubcontractLine[];
  charges: ChargeLine[];
};

export type JobCostBreakdown = {
  materialCost: number;
  labourCost: number;
  subcontractCost: number;
  absorbedChargeCost: number;
  billedChargeTotal: number;
  totalJobCost: number;
  quotedAmount: number;
  grossMarginAmount: number;
  grossMarginPct: number;
  // Lines that carry no cost snapshot. A non-zero count means the margin shown
  // is optimistic and the job is not ready to close.
  uncostedLines: number;
  canClose: boolean;
};

function money(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return value;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeJobCost(input: JobCostInput): JobCostBreakdown {
  let materialCost = 0;
  let uncostedLines = 0;

  for (const line of input.materials) {
    if (typeof line.unitCost !== "number" || !Number.isFinite(line.unitCost)) {
      uncostedLines++;
      continue;
    }
    materialCost += money(line.quantityUsed) * line.unitCost;
  }

  const labourCost = input.labour.reduce(
    (sum, line) => sum + money(line.hours) * money(line.hourlyRate),
    0
  );

  const subcontractCost = input.subcontract.reduce(
    (sum, line) => sum + money(line.amount),
    0
  );

  let absorbedChargeCost = 0;
  let billedChargeTotal = 0;
  for (const line of input.charges) {
    if (line.treatment === "BILLED") billedChargeTotal += money(line.amount);
    else if (line.treatment === "ABSORBED") absorbedChargeCost += money(line.amount);
    // INTERNAL lines affect neither side.
  }

  const totalJobCost = materialCost + labourCost + subcontractCost + absorbedChargeCost;
  const quotedAmount = money(input.quotedAmount);

  const grossMarginAmount = quotedAmount - totalJobCost;
  const grossMarginPct =
    quotedAmount > 0 ? round2((grossMarginAmount / quotedAmount) * 100) : 0;

  return {
    materialCost: round2(materialCost),
    labourCost: round2(labourCost),
    subcontractCost: round2(subcontractCost),
    absorbedChargeCost: round2(absorbedChargeCost),
    billedChargeTotal: round2(billedChargeTotal),
    totalJobCost: round2(totalJobCost),
    quotedAmount: round2(quotedAmount),
    grossMarginAmount: round2(grossMarginAmount),
    grossMarginPct,
    uncostedLines,
    // A job cannot be signed off while any material line has no cost: the
    // margin would be flattered by exactly the amount that is missing.
    canClose: uncostedLines === 0,
  };
}

// ---------------------------------------------------------------------------
// Documents
//
// Two renderings of one job. The customer invoice must never expose cost or
// margin, so it is built by explicit projection rather than by deleting fields
// from a richer object — forgetting a field is then impossible by
// construction.
// ---------------------------------------------------------------------------

export type CustomerInvoiceLine = {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export type CustomerInvoice = {
  kind: "INVOICE";
  documentNumber: string;
  customerName: string;
  jobTitle: string;
  issuedOn: string;
  dueOn: string | null;
  deliveryAddress: string | null;
  lines: CustomerInvoiceLine[];
  // VAT is charged on top of the supply value. It is collected on behalf of
  // the revenue authority and owed to them, so it is never part of the
  // business's income and never part of its margin.
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
};

export function applyVat(subtotal: number, vatRate: number): {
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
} {
  const net = money(subtotal);
  const rate = money(vatRate);
  const vatAmount = round2((net * rate) / 100);
  return {
    subtotal: round2(net),
    vatRate: rate,
    vatAmount,
    total: round2(net + vatAmount),
  };
}

export function buildCustomerInvoice(input: {
  documentNumber: string;
  customerName: string;
  jobTitle: string;
  issuedOn: string;
  dueOn?: string | null;
  deliveryAddress?: string | null;
  itemLines: { description: string; quantity: number; unitPrice: number }[];
  billedCharges: ChargeLine[];
  vatRate?: number;
}): CustomerInvoice {
  const lines: CustomerInvoiceLine[] = [
    ...input.itemLines.map((line) => ({
      description: line.description,
      quantity: money(line.quantity),
      unitPrice: money(line.unitPrice),
      amount: round2(money(line.quantity) * money(line.unitPrice)),
    })),
    ...input.billedCharges
      // Only BILLED charges belong on an invoice. ABSORBED and INTERNAL must
      // never appear — absorbed charges in particular are our own margin.
      .filter((c) => c.treatment === "BILLED")
      .map((c) => ({
        description: c.description,
        quantity: 1,
        unitPrice: round2(money(c.amount)),
        amount: round2(money(c.amount)),
      })),
  ];

  const subtotal = round2(lines.reduce((sum, line) => sum + line.amount, 0));
  const totals = applyVat(subtotal, money(input.vatRate));

  return {
    kind: "INVOICE",
    documentNumber: input.documentNumber,
    customerName: input.customerName,
    jobTitle: input.jobTitle,
    issuedOn: input.issuedOn,
    dueOn: input.dueOn ?? null,
    deliveryAddress: input.deliveryAddress ?? null,
    lines,
    ...totals,
  };
}

export type InternalJobRecord = {
  kind: "JOB_RECORD";
  documentNumber: string;
  jobTitle: string;
  customerName: string;
  costedOn: string;
  materialLines: { description: string; quantity: number; unitCost: number; amount: number }[];
  labourLines: {
    person: string;
    workedOn: string;
    hours: number;
    hourlyRate: number;
    amount: number;
    description: string;
  }[];
  subcontractLines: { description: string; amount: number }[];
  totals: JobCostBreakdown;
  uncostedMaterialLines: number;
};

export function buildInternalJobRecord(input: {
  documentNumber: string;
  jobTitle: string;
  customerName: string;
  costedOn: string;
  materials: MaterialLine[];
  labour: LabourLine[];
  subcontract: SubcontractLine[];
  quotedAmount: number | null;
}): InternalJobRecord {
  const materialLines = input.materials.map((line) => ({
    description: line.description || "Material",
    quantity: money(line.quantityUsed),
    unitCost: money(line.unitCost),
    amount: round2(money(line.quantityUsed) * money(line.unitCost)),
  }));

  const labourLines = input.labour.map((line) => ({
    person: line.userName || "Unassigned",
    workedOn: line.workedOn,
    hours: money(line.hours),
    hourlyRate: money(line.hourlyRate),
    amount: round2(money(line.hours) * money(line.hourlyRate)),
    description: line.description || "",
  }));

  return {
    kind: "JOB_RECORD",
    documentNumber: input.documentNumber,
    jobTitle: input.jobTitle,
    customerName: input.customerName,
    costedOn: input.costedOn,
    materialLines,
    labourLines,
    subcontractLines: input.subcontract.map((line) => ({
      description: line.description,
      amount: round2(money(line.amount)),
    })),
    totals: computeJobCost({
      quotedAmount: input.quotedAmount,
      materials: input.materials,
      labour: input.labour,
      subcontract: input.subcontract,
      charges: [],
    }),
    uncostedMaterialLines: input.materials.filter(
      (l) => typeof l.unitCost !== "number" || !Number.isFinite(l.unitCost)
    ).length,
  };
}