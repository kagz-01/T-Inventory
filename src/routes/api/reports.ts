import { CompatRequest as NextRequest, CompatResponse as NextResponse, toCompatRequest } from "@/lib/http-compat";
import { supabaseAdmin } from "@/lib/supabase";
import { requireCommercialUser } from "@/lib/permissions";

async function _GET(req: NextRequest) {
  const guard = await requireCommercialUser();
  if ("error" in guard) return guard.error;
  const user = guard;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type"); // inventory | purchases | sales | production | employees
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const orgId = user.organizationId;

  const dateFilter = (col: string) => {
    let q = supabaseAdmin.from(col).select("*").eq("organizationId", orgId);
    if (from) q = q.gte("createdAt", from);
    if (to) q = q.lte("createdAt", to);
    return q;
  };

  switch (type) {
    case "inventory": {
      const { data: materials } = await supabaseAdmin
        .from("materials")
        .select("*")
        .eq("organizationId", orgId);

      const { data: movements } = await supabaseAdmin
        .from("stock_movements")
        .select("*, material:materials(id, name, unit)")
        .eq("organizationId", orgId)
        .order("createdAt", { ascending: false });

      const list = materials ?? [];
      const lowStock = list.filter((m) => m.stockOnHand <= m.reorderThreshold);
      const totalItems = list.reduce((sum, m) => sum + m.stockOnHand, 0);
      const totalValue = list.reduce((sum, m) => sum + (m.stockOnHand * (m.costPerUnit || 0)), 0);

      return NextResponse.json({
        materials: list,
        lowStock,
        totalItems,
        totalValue,
        movements: movements ?? [],
      });
    }

    case "purchases": {
      const { data: pos } = await supabaseAdmin
        .from("purchase_orders")
        .select("*, supplier:vendors(id, name)")
        .eq("organizationId", orgId)
        .order("createdAt", { ascending: false });

      const { data: items } = await supabaseAdmin
        .from("purchase_order_items")
        .select("*, purchase_order:purchase_orders(id, organizationId, createdAt)")
        .eq("purchase_order.organizationId", orgId);

      const poList = pos ?? [];
      const totalSpend = poList.reduce((sum, po) => sum + (po.totalEstimate || 0), 0);
      const pendingPOs = poList.filter((p) => p.status === "DRAFT" || p.status === "SUBMITTED");

      return NextResponse.json({
        purchaseOrders: poList,
        totalSpend,
        pendingCount: pendingPOs.length,
        items: items ?? [],
      });
    }

    case "sales": {
      const { data: orders } = await supabaseAdmin
        .from("customer_orders")
        .select("*")
        .eq("organizationId", orgId)
        .order("createdAt", { ascending: false });

      const orderList = orders ?? [];
      const totalRevenue = orderList.reduce((sum, o) => sum + (o.quotedAmount || 0), 0);
      const totalPaid = orderList.reduce((sum, o) => sum + (o.paidAmount || 0), 0);
      const pending = orderList.filter((o) => !["COMPLETED", "CANCELLED"].includes(o.status));
      const byType = orderList.reduce((acc, o) => {
        acc[o.orderType] = (acc[o.orderType] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      return NextResponse.json({
        orders: orderList,
        totalRevenue,
        totalPaid,
        outstanding: totalRevenue - totalPaid,
        pendingCount: pending.length,
        byType,
      });
    }

    case "production": {
      const { data: jobs } = await supabaseAdmin
        .from("production_jobs")
        .select("*, assignedTo:users(id, name), customerOrder:customer_orders(id, customerName)")
        .eq("organizationId", orgId)
        .order("createdAt", { ascending: false });

      const jobList = jobs ?? [];
      const completed = jobList.filter((j) => j.status === "COMPLETED");
      const inProgress = jobList.filter((j) => j.status === "IN_PROGRESS");

      return NextResponse.json({
        jobs: jobList,
        totalJobs: jobList.length,
        completedCount: completed.length,
        inProgressCount: inProgress.length,
      });
    }

    case "employees": {
      const { data: members } = await supabaseAdmin
        .from("users")
        .select("id, name, email, role, active")
        .eq("organizationId", orgId);

      const { data: attendance } = await supabaseAdmin
        .from("attendance")
        .select("*, user:users(id, name)")
        .eq("organizationId", orgId);

      const { data: tasks } = await supabaseAdmin
        .from("sourcing_tasks")
        .select("id, assignedToId, status, lastActivityAt")
        .eq("organizationId", orgId);

      const memberList = members ?? [];
      const activeMembers = memberList.filter((m) => m.active);

      return NextResponse.json({
        members: memberList,
        activeCount: activeMembers.length,
        attendance: attendance ?? [],
        tasks: tasks ?? [],
      });
    }

    case "profit": {
      // Cost here is cost of goods sold: material actually consumed to deliver
      // work. It previously added total stock on hand (a balance-sheet figure)
      // to purchase orders (a flow) and compared the sum against revenue, which
      // meant holding more inventory made the business look less profitable and
      // double-counted anything already bought through a PO.
      const from = searchParams.get("from");
      const to = searchParams.get("to");

      let orderQuery = supabaseAdmin
        .from("customer_orders")
        .select("*")
        .eq("organizationId", orgId);
      if (from) orderQuery = orderQuery.gte("createdAt", from);
      if (to) orderQuery = orderQuery.lte("createdAt", to);

      let poQuery = supabaseAdmin
        .from("purchase_orders")
        .select("*")
        .eq("organizationId", orgId);
      if (from) poQuery = poQuery.gte("createdAt", from);
      if (to) poQuery = poQuery.lte("createdAt", to);

      const [{ data: orders }, { data: pos }, { data: issued }] = await Promise.all([
        orderQuery,
        poQuery,
        supabaseAdmin
          .from("production_materials")
          .select("quantityUsed, unitCost, productionJob:production_jobs(id, status, organizationId)")
          .eq("organizationId", orgId),
      ]);

      const orderList = orders ?? [];
      const poList = pos ?? [];

      const totalRevenue = orderList.reduce((sum, o) => sum + (o.quotedAmount || 0), 0);

      // PostgREST returns an embedded relation as an object or an array
      // depending on the relationship; normalise before use.
      const cogsList = (issued ?? [])
        .map((row) => {
          const job = Array.isArray(row.productionJob)
            ? row.productionJob[0]
            : row.productionJob;
          return { quantityUsed: row.quantityUsed, unitCost: row.unitCost, job };
        })
        .filter((row) => row.job && row.job.status !== "CANCELLED");

      // unitCost is snapshotted at issue time (migration 001). Rows issued
      // before that existed have no snapshot, so they are counted separately
      // rather than silently valued at zero.
      const costedRows = cogsList.filter((r) => typeof r.unitCost === "number");
      const uncostedRows = cogsList.filter((r) => typeof r.unitCost !== "number");

      const totalMaterialCost = costedRows.reduce(
        (sum, r) => sum + r.quantityUsed * (r.unitCost as number),
        0
      );

      // Reported, not deducted: purchasing spend is capitalised into stock, so
      // adding it here alongside COGS would double-count.
      const totalPOCost = poList.reduce((sum, po) => sum + (po.totalEstimate || 0), 0);

      const totalCost = totalMaterialCost;
      const grossProfit = totalRevenue - totalCost;
      const margin = totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 100) : 0;

      return NextResponse.json({
        totalRevenue,
        totalCost,
        totalPOCost,
        totalMaterialCost,
        grossProfit,
        margin,
        ordersCount: orderList.length,
        poCount: poList.length,
        // Issues that predate cost snapshotting — profit on these is understated.
        uncostedIssues: uncostedRows.length,
        issuedQuantity: cogsList.reduce((sum, r) => sum + (r.quantityUsed || 0), 0),
      });
    }

    default:
      return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  }
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/reports")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: Record<string, string> }) => (_GET as any)(toCompatRequest(request) as any, { params: Object.assign(Promise.resolve(params), params) } as any),
    },
  },
});
