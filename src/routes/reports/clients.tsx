"use client";

import { useEffect, useState } from "react";
import { Building2, ArrowUpRight, CheckCircle2, Clock3, Users } from "lucide-react";
import ReportsNav from "@/components/ReportsNav";
import Reveal from "@/components/Reveal";

type ClientMetrics = {
  totalCustomers: number;
  repeatCustomers: number;
  repeatRate: number;
  totalProjects: number;
  referenceProjects: number;
  openFollowUps: number;
  thisYearProjects: number;
};

function ClientReportsPage() {
  const [metrics, setMetrics] = useState<ClientMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/clients/metrics");
      const data = await res.json();
      setMetrics(data);
      setLoading(false);
    }

    load();
  }, []);

  const cards = [
    { label: "Clients", value: metrics?.totalCustomers ?? 0, icon: Users, tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
    { label: "Repeat customers", value: `${metrics?.repeatCustomers ?? 0} (${metrics?.repeatRate ?? 0}%)`, icon: CheckCircle2, tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
    { label: "Project records", value: metrics?.totalProjects ?? 0, icon: Building2, tone: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
    { label: "Reference work", value: metrics?.referenceProjects ?? 0, icon: ArrowUpRight, tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
    { label: "Open follow-ups", value: metrics?.openFollowUps ?? 0, icon: Clock3, tone: "bg-rose-500/10 text-rose-600 dark:text-rose-400" },
    { label: "This year", value: metrics?.thisYearProjects ?? 0, icon: Building2, tone: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400" },
  ];

  return (
    <div className="space-y-6">
      <Reveal>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Client retention</h1>
          <p className="text-sm text-muted-foreground mt-1">Repeat-business performance and reference-library health.</p>
        </div>
      </Reveal>

      <Reveal delay={60}>
        <ReportsNav />
      </Reveal>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card, index) => (
          <Reveal key={card.label} delay={120 + index * 80}>
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.tone}`}>
                  <card.icon className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-5">
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <p className="mt-2 text-2xl font-bold tracking-tight">
                  {loading ? "—" : card.value}
                </p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/reports/clients")({
  component: ClientReportsPage,
});
