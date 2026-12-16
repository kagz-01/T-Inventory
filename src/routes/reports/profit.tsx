"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import ReportsNav from "@/components/ReportsNav";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingCart,
  Package,
  AlertCircle,
} from "lucide-react";

type ProfitData = {
  totalRevenue: number;
  totalCost: number;
  totalPOCost: number;
  totalMaterialCost: number;
  grossProfit: number;
  margin: number;
  ordersCount: number;
  poCount: number;
  uncostedIssues: number;
  issuedQuantity: number;
};

function formatCurrency(amount: number) {
  return `KES ${amount.toLocaleString()}`;
}

function ProfitReportPage() {
  const [data, setData] = useState<ProfitData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports?type=profit")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      });
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <ReportsNav />
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card-glass rounded-2xl p-6">
              <Skeleton className="h-4 w-24 mb-3" />
              <Skeleton className="h-8 w-32" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const isProfit = data.grossProfit >= 0;

  return (
    <div className="space-y-6">
      <ReportsNav />

      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profit & Cost Report</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Revenue vs. costs across {data.ordersCount} orders and {data.poCount} purchase orders
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-glass rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10">
              <DollarSign className="h-4 w-4 text-emerald-500" />
            </div>
            <span className="text-xs font-medium text-muted-foreground">Total Revenue</span>
          </div>
          <p className="text-2xl font-bold font-mono">{formatCurrency(data.totalRevenue)}</p>
          <p className="text-xs text-muted-foreground mt-1.5">From customer orders</p>
        </div>

        <div className="card-glass rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500/10">
              <ShoppingCart className="h-4 w-4 text-red-500" />
            </div>
            <span className="text-xs font-medium text-muted-foreground">Total Cost</span>
          </div>
          <p className="text-2xl font-bold font-mono">{formatCurrency(data.totalCost)}</p>
          <p className="text-xs text-muted-foreground mt-1.5">Material consumed (COGS)</p>
        </div>

        <div className="card-glass rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${isProfit ? "bg-emerald-500/10" : "bg-red-500/10"}`}>
              {isProfit ? (
                <TrendingUp className="h-4 w-4 text-emerald-500" />
              ) : (
                <TrendingDown className="h-4 w-4 text-red-500" />
              )}
            </div>
            <span className="text-xs font-medium text-muted-foreground">Gross Profit</span>
          </div>
          <p className={`text-2xl font-bold font-mono ${isProfit ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
            {isProfit ? "" : "-"}{formatCurrency(Math.abs(data.grossProfit))}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5">{data.margin}% margin</p>
        </div>

        <div className="card-glass rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10">
              <Package className="h-4 w-4 text-amber-500" />
            </div>
            <span className="text-xs font-medium text-muted-foreground">Material Value</span>
          </div>
          <p className="text-2xl font-bold font-mono">{formatCurrency(data.totalMaterialCost)}</p>
          <p className="text-xs text-muted-foreground mt-1.5">Consumed on delivered work</p>
        </div>
      </div>

      {data.uncostedIssues > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-sm text-amber-700 dark:text-amber-300">
            {data.uncostedIssues} material issue{data.uncostedIssues === 1 ? "" : "s"} predates cost
            snapshotting and is counted as zero cost. Profit on those jobs is overstated. Re-cost
            them from{" "}
            <span className="font-mono">material_costs</span> or the relevant PO.
          </p>
        </div>
      )}

      {/* Purchasing spend is shown separately: it capitalises into stock, so
          including it alongside COGS would double-count. */}
      <div className="card-glass rounded-2xl p-6">
        <h2 className="text-sm font-semibold font-display mb-1">Purchasing</h2>
        <p className="text-xs text-muted-foreground mb-4">
          Spend committed to purchase orders. Not deducted from profit — it becomes stock.
        </p>
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Purchase Orders</span>
          <span className="text-sm font-mono font-medium">{formatCurrency(data.totalPOCost)}</span>
        </div>
      </div>

      {/* Revenue vs Cost Summary */}
      <div className="card-glass rounded-2xl p-6">
        <h2 className="text-sm font-semibold font-display mb-4">Summary</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="text-center p-4 rounded-xl bg-muted/30">
            <p className="text-xs text-muted-foreground mb-1">Revenue</p>
            <p className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(data.totalRevenue)}</p>
          </div>
          <div className="text-center p-4 rounded-xl bg-muted/30">
            <p className="text-xs text-muted-foreground mb-1">Costs</p>
            <p className="text-lg font-bold font-mono text-red-600 dark:text-red-400">{formatCurrency(data.totalCost)}</p>
          </div>
          <div className="text-center p-4 rounded-xl bg-muted/30">
            <p className="text-xs text-muted-foreground mb-1">Profit</p>
            <p className={`text-lg font-bold font-mono ${isProfit ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
              {isProfit ? "" : "-"}{formatCurrency(Math.abs(data.grossProfit))}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/reports/profit")({
  component: ProfitReportPage,
});
