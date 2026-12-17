"use client";

import { useState } from "react";
import { useSession, signOutApp as signOut } from "@/lib/auth-client";
import { useCompatPathname as usePathname } from "@/lib/navigation-compat";
import Sidebar, { ThemeToggle } from "@/components/Sidebar";
import { LogOut, PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";

const PUBLIC_PATHS = ["/", "/login", "/invite", "/operations-overview"];

export default function AppShell({
  children,
  isAuthenticated: _isAuthenticated,
}: {
  children: React.ReactNode;
  isAuthenticated?: boolean;
}) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const isPublicPath = PUBLIC_PATHS.some(
    (p) => pathname === p || (p !== "/" && pathname.startsWith(`${p}/`))
  );

  // Public auth/landing screens render full-bleed without shell chrome
  if (isPublicPath || status === "unauthenticated" || !session?.user) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
      />

      <div
        className={cn(
          "min-h-screen pb-20 md:pb-6 transition-all duration-200",
          sidebarCollapsed ? "md:pl-0" : "md:pl-[252px]"
        )}
      >
        {/* Sticky Top Workspace Header (TouchDesk-style) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/60 bg-background/90 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2.5">
            {sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                className="hidden md:grid h-9 w-9 place-items-center rounded-xl border border-border/60 text-muted-foreground hover:text-foreground transition"
                aria-label="Expand sidebar"
                title="Expand sidebar"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            )}
            <p className="text-sm font-semibold tracking-tight">
              Touchline Inventory
            </p>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => signOut("/login")}
              className="md:hidden grid h-9 w-9 place-items-center rounded-xl border border-border/60 text-muted-foreground hover:text-destructive"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="w-full px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
