import { supabaseAdmin } from "@/lib/supabase";
import { computeJobCost, type JobCostBreakdown } from "@/lib/jobCosting";
import { averageDailyUsage } from "@/lib/replenishment";
import { Role } from "@/types/dbEnums";

export type JobCostingDetail = {
  job: {
    id: string;
    title: string;
    status: string;
    quotedAmount: number | null;
    customerOrderId: string | null;
    startDate: string | null;
    dueDate: string | null;
    completedAt: string | null;
    costedAt: string | null;
    totalJobCost: number | null;
    grossMarginAmount: number | null;
    grossMarginPct: number | null;
  };
  customer: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  } | null;
  order: {
    id: string;
    orderNumber: number | null;
    customerName: string;
    orderType: string;
  } | null;
  // What the customer is actually billed. This — not the material issue list —
  // is the source for an invoice. Customers are not charged per sheet.
  orderItems: {
    id: string;
    description: string;
    quantity: number;
    unitPrice: number | null;
    lineTotal: number;
  }[];
  materials: {
    id: string;
    materialId: string;
    name: string;
    unit: string;
    description: string | null;
    photoUrl: string | null;
    quantityUsed: number;
    unitCost: number | null;
    lineCost: number;
    issuedAt: string | null;
  }[];
  labour: {
    id: string;
    userId: string | null;
    person: string;
    workedOn: string;
    hours: number;
    hourlyRate: number;
    amount: number;
    description: string | null;
  }[];
  subcontract: {
    id: string;
    description: string;
    amount: number;
    vendorName: string | null;
    status: string;
  }[];
  charges: {
    id: string;
    description: string;
    amount: number;
    treatment: string;
  }[];
  totals: JobCostBreakdown;
  // What an employee is allowed to see: their own hours and the job's status,
  // but never the money.
  employeeView?: {
    jobId: string;
    title: string;
    status: string;
    dueDate: string | null;
    myHours: number;
    myEntries: {
      id: string;
      workedOn: string;
      hours: number;
      description: string | null;
    }[];
  };
};

export async function loadJobCosting(
  organizationId: string,
  jobId: string,
  viewer: { id: string; role: Role }
): Promise<JobCostingDetail | null> {
  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .select("*")
    .eq("id", jobId)
    .eq("organizationId", organizationId)
    .maybeSingle();

  if (!job) return null;

  const [{ data: materials }, { data: labour }, { data: subcontract }, { data: charges }, orderRes] =
    await Promise.all([
      supabaseAdmin
        .from("production_materials")
        .select(
          "id, materialId, quantityUsed, unitCost, description, photoUrl, issuedAt, material:materials(name, unit)"
        )
        .eq("productionJobId", jobId)
        .order("issuedAt", { ascending: true }),
      supabaseAdmin
        .from("job_labour")
        .select(
          "id, userId, workedOn, hours, hourlyRate, description, assignee:users(id, name)"
        )
        .eq("productionJobId", jobId)
        .order("workedOn", { ascending: true }),
      supabaseAdmin
        .from("job_subcontract")
        .select("id, description, amount, status, vendor:vendors(name)")
        .eq("productionJobId", jobId)
        .order("createdAt", { ascending: true }),
      supabaseAdmin
        .from("job_charges")
        .select("id, description, amount, treatment")
        .eq("productionJobId", jobId)
        .order("sortOrder", { ascending: true }),
      job.customerOrderId
        ? supabaseAdmin
            .from("customer_orders")
            .select("id, orderNumber, customerName, orderType, customerId")
            .eq("id", job.customerOrderId)
            .maybeSingle()
        : Promise.resolve({ data: null as any }),
    ]);

  const orderItems = orderRes.data
    ? (
        await supabaseAdmin
          .from("customer_order_items")
          .select("id, description, quantity, unitPrice")
          .eq("customerOrderId", orderRes.data.id)
      ).data ?? []
    : [];

  const orderItemRows = (orderItems as any[]).map((row) => {
    const quantity = Number(row.quantity) || 0;
    const unitPrice = typeof row.unitPrice === "number" ? row.unitPrice : 0;
    return {
      id: row.id,
      description: row.description,
      quantity,
      unitPrice,
      lineTotal: Math.round(quantity * unitPrice * 100) / 100,
    };
  });

  // An order's customer may be a linked client record or, for older rows, just
  // a typed name. Fall back to the name so history is never orphaned.
  let customer: JobCostingDetail["customer"] = null;
  if (orderRes.data) {
    const order = orderRes.data;
    if (order.customerId) {
      const { data: c } = await supabaseAdmin
        .from("client_companies")
        .select("id, name, phone, email")
        .eq("id", order.customerId)
        .maybeSingle();
      if (c) customer = c;
    }
    if (!customer) {
      customer = {
        id: order.customerId || `name:${order.customerName}`,
        name: order.customerName,
        phone: null,
        email: null,
      };
    }
  }

  const materialRows = (materials ?? []).map((row: any) => {
    const material = Array.isArray(row.material) ? row.material[0] : row.material;
    const unitCost = typeof row.unitCost === "number" ? row.unitCost : null;
    return {
      id: row.id,
      materialId: row.materialId,
      name: material?.name ?? "Material",
      unit: material?.unit ?? "",
      description: row.description ?? null,
      photoUrl: row.photoUrl ?? null,
      quantityUsed: Number(row.quantityUsed) || 0,
      unitCost,
      lineCost:
        unitCost === null ? 0 : Math.round(Number(row.quantityUsed) * unitCost * 100) / 100,
      issuedAt: row.issuedAt ?? null,
    };
  });

  const labourRows = (labour ?? []).map((row: any) => {
    const assignee = Array.isArray(row.assignee) ? row.assignee[0] : row.assignee;
    const hours = Number(row.hours) || 0;
    const hourlyRate = Number(row.hourlyRate) || 0;
    return {
      id: row.id,
      userId: row.userId ?? null,
      person: assignee?.name ?? "Unassigned",
      workedOn: row.workedOn,
      hours,
      hourlyRate,
      amount: Math.round(hours * hourlyRate * 100) / 100,
      description: row.description ?? null,
    };
  });

  const subcontractRows = (subcontract ?? []).map((row: any) => {
    const vendor = Array.isArray(row.vendor) ? row.vendor[0] : row.vendor;
    return {
      id: row.id,
      description: row.description,
      amount: Number(row.amount) || 0,
      vendorName: vendor?.name ?? null,
      status: row.status,
    };
  });

  const chargeRows = (charges ?? []).map((row: any) => ({
    id: row.id,
    description: row.description,
    amount: Number(row.amount) || 0,
    treatment: row.treatment,
  }));

  const totals = computeJobCost({
    quotedAmount: job.quotedAmount ?? null,
    materials: materialRows.map((m) => ({
      quantityUsed: m.quantityUsed,
      unitCost: m.unitCost,
      description: m.description,
    })),
    labour: labourRows,
    subcontract: subcontractRows.map((s) => ({
      description: s.description,
      amount: s.amount,
    })),
    charges: chargeRows as any,
  });

  const detail: JobCostingDetail = {
    job: {
      id: job.id,
      title: job.title,
      status: job.status,
      quotedAmount: job.quotedAmount ?? null,
      customerOrderId: job.customerOrderId ?? null,
      startDate: job.startDate ?? null,
      dueDate: job.dueDate ?? null,
      completedAt: job.completedAt ?? null,
      costedAt: job.costedAt ?? null,
      totalJobCost: job.totalJobCost ?? null,
      grossMarginAmount: job.grossMarginAmount ?? null,
      grossMarginPct: job.grossMarginPct ?? null,
    },
    customer,
    order: orderRes.data
      ? {
          id: orderRes.data.id,
          orderNumber: orderRes.data.orderNumber ?? null,
          customerName: orderRes.data.customerName,
          orderType: orderRes.data.orderType,
        }
      : null,
    orderItems: orderItemRows,
    materials: materialRows,
    labour: labourRows,
    subcontract: subcontractRows,
    charges: chargeRows,
    totals,
  };

  if (viewer.role === "EMPLOYEE") {
    const mine = labourRows.filter((l) => l.userId === viewer.id);
    detail.employeeView = {
      jobId: job.id,
      title: job.title,
      status: job.status,
      dueDate: job.dueDate ?? null,
      myHours: Math.round(mine.reduce((sum, l) => sum + l.hours, 0) * 100) / 100,
      myEntries: mine.map((l) => ({
        id: l.id,
        workedOn: l.workedOn,
        hours: l.hours,
        description: l.description,
      })),
    };
  }

  return detail;
}

// Cost freeze on close. Returns the totals written, or null when the job cannot
// be closed — the caller must not silently persist a job whose margin is
// flattered by missing costs.
export async function closeJobCosting(
  organizationId: string,
  jobId: string,
  actorId: string
): Promise<{ ok: true; totals: JobCostBreakdown } | { ok: false; reason: string }> {
  const { data: job } = await supabaseAdmin
    .from("production_jobs")
    .select("id, costedAt")
    .eq("id", jobId)
    .eq("organizationId", organizationId)
    .maybeSingle();

  if (!job) return { ok: false, reason: "Job not found" };
  if (job.costedAt) return { ok: false, reason: "Job is already closed" };

  const detail = await loadJobCosting(organizationId, jobId, {
    id: actorId,
    role: Role.ADMIN,
  });
  if (!detail) return { ok: false, reason: "Job not found" };

  if (!detail.totals.canClose) {
    return {
      ok: false,
      reason: `${detail.totals.uncostedLines} material line(s) have no cost. Enter a cost for every material before closing.`,
    };
  }

  if (detail.totals.quotedAmount <= 0) {
    return { ok: false, reason: "Set a quoted amount before closing the job." };
  }

  const t = detail.totals;
  const now = new Date().toISOString();

  const { error } = await supabaseAdmin
    .from("production_jobs")
    .update({
      totalMaterialCost: t.materialCost,
      totalLabourCost: t.labourCost,
      totalSubcontractCost: t.subcontractCost,
      totalChargesCost: t.absorbedChargeCost,
      totalJobCost: t.totalJobCost,
      grossMarginAmount: t.grossMarginAmount,
      grossMarginPct: t.grossMarginPct,
      costedAt: now,
      costedBy: actorId,
    })
    .eq("id", jobId)
    .eq("organizationId", organizationId);

  if (error) return { ok: false, reason: error.message };

  return { ok: true, totals: t };
}