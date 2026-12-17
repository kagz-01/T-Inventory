"use client";

import { CompatLink as Link, useCompatPathname as usePathname } from "@/lib/navigation-compat";
import { useSession } from "@/lib/auth-client";
import { FileSpreadsheet, Package, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

const INVENTORY_TABS = [
  { href: "/materials", label: "Materials", icon: Package, roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
  { href: "/suppliers", label: "Suppliers", icon: Truck, roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
  { href: "/suppliers/purchase-orders", label: "Purchase Orders", icon: FileSpreadsheet, roles: ["ADMIN", "MANAGER"] },
];

export default function InventoryTabs() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role || "EMPLOYEE";

  const tabs = INVENTORY_TABS.filter((t) => t.roles.includes(role));

  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-border/70 bg-muted/40 p-1">
      {tabs.map((tab) => {
        const active =
          tab.href === "/suppliers"
            ? pathname === "/suppliers"
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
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
