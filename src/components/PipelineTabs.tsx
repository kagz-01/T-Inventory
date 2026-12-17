"use client";

import { CompatLink as Link, useCompatPathname as usePathname } from "@/lib/navigation-compat";
import { ClipboardList, FolderKanban, Target } from "lucide-react";
import { cn } from "@/lib/utils";

const PIPELINE_TABS = [
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/leads", label: "Incoming Leads", icon: Target },
  { href: "/projects", label: "Projects", icon: FolderKanban },
];

export default function PipelineTabs() {
  const pathname = usePathname();

  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-border/70 bg-muted/40 p-1">
      {PIPELINE_TABS.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition",
              active
                ? "bg-card text-foreground shadow-sm border border-border/60"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <tab.icon className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
