"use client";

import { CompatLink as Link, useCompatPathname as usePathname } from "@/lib/navigation-compat";
import { useSession } from "@/lib/auth-client";
import { Hammer, ListTodo } from "lucide-react";
import { cn } from "@/lib/utils";

const WORK_TABS = [
  { href: "/production", label: "Production Jobs", icon: Hammer },
  { href: "/tasks", label: "Tasks", icon: ListTodo },
];

export default function WorkTabs() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role || "EMPLOYEE";

  // Employees only work in Tasks
  if (role === "EMPLOYEE") return null;

  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-border/70 bg-muted/40 p-1">
      {WORK_TABS.map((tab) => {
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
