"use client";

import { CompatImage as Image } from "@/lib/navigation-compat";
import { CompatLink as Link } from "@/lib/navigation-compat";
import { useCompatPathname as usePathname } from "@/lib/navigation-compat";
import { useSession, signOutApp as signOut } from "@/lib/auth-client";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  ListTodo,
  Package,
  Truck,
  Users,
  Settings,
  LogOut,
  Sun,
  Moon,
  Target,
  Search,
  ClipboardList,
  Hammer,
  BarChart3,
  Crown,
  Shield,
  UserCheck,
  Building2,
  MoreHorizontal,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isDemoEmail } from "@/lib/demo";
import { getDefaultRouteForRole } from "@/lib/role-routing";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "MANAGER"] },
  { href: "/orders", label: "Orders", icon: ClipboardList, roles: ["ADMIN", "MANAGER"] },
  { href: "/production", label: "Production", icon: Hammer, roles: ["ADMIN", "MANAGER"] },
  { href: "/clients", label: "Reference Library", icon: Building2, roles: ["ADMIN", "MANAGER"] },
  { href: "/tasks", label: "Tasks", icon: ListTodo, roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
  { href: "/materials", label: "Materials", icon: Package, roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
  { href: "/suppliers", label: "Suppliers", icon: Truck, roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
  { href: "/employees", label: "Team", icon: Users, roles: ["ADMIN", "MANAGER"] },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ["ADMIN", "MANAGER"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN"] },
];

const mobilePrimaryTabs: Record<string, { href: string; label: string; icon: React.ElementType }[]> = {
  ADMIN: [
    { href: "/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/orders", label: "Orders", icon: ClipboardList },
    { href: "/production", label: "Production", icon: Hammer },
    { href: "/materials", label: "Stock", icon: Package },
  ],
  MANAGER: [
    { href: "/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/orders", label: "Orders", icon: ClipboardList },
    { href: "/production", label: "Production", icon: Hammer },
    { href: "/tasks", label: "Tasks", icon: ListTodo },
  ],
  EMPLOYEE: [
    { href: "/tasks", label: "Tasks", icon: ListTodo },
    { href: "/materials", label: "Stock", icon: Package },
    { href: "/suppliers", label: "Suppliers", icon: Truck },
  ],
};

const roleIcons: Record<string, React.ElementType> = {
  ADMIN: Crown,
  MANAGER: Shield,
  EMPLOYEE: UserCheck,
};

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <Button variant="ghost" size="icon" className="h-8 w-8" />;
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
    >
      <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [moreOpen, setMoreOpen] = useState(false);
  const role = (session?.user as any)?.role || "EMPLOYEE";
  const isDemoUser = isDemoEmail(session?.user?.email);
  if (!session?.user) return null;

  const RoleIcon = roleIcons[role] || UserCheck;
  const homeRoute = getDefaultRouteForRole(role);
  const primaryMobile = mobilePrimaryTabs[role] || mobilePrimaryTabs.EMPLOYEE;
  const primaryHrefs = new Set(primaryMobile.map((t) => t.href));
  const moreItems = navItems.filter(
    (item) => item.roles.includes(role) && !primaryHrefs.has(item.href)
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 z-40 h-screen w-[240px] flex-col border-r border-border/50 glass-nav">
        {/* Logo */}
        <div className="flex h-14 items-center border-b border-border/50 px-4">
          <Link href={homeRoute} className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-border bg-background/90 shadow-sm transition-all duration-300 group-hover:shadow-md group-hover:shadow-primary/20">
              <img
                src="/logo/logo.png"
                alt="Touchline logo"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-sm font-semibold tracking-tight font-display">Touchline</span>
          </Link>
        </div>

        {/* Search trigger */}
        <div className="px-3 pt-3">
          <button
            className="flex w-full items-center gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-sm text-muted-foreground transition-all duration-300 hover:bg-muted/60 hover:border-border"
            onClick={() => {
              document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
            }}
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">Search...</span>
            <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border border-border/50 bg-muted/50 px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
              <span className="text-xs">Ctrl</span>K
            </kbd>
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          <div className="flex flex-col gap-0.5">
            {navItems
              .filter((item) => item.roles.includes(role))
              .map((item) => {
                const isActive = pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-300",
                      isActive
                        ? "nav-active"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
          </div>
        </nav>

        {/* Bottom section */}
        <div className="border-t border-border/50 px-3 py-3">
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{session.user.name}</p>
              <div className="flex items-center gap-1">
                <RoleIcon className={cn(
                  "h-3 w-3",
                  role === "ADMIN" && "text-amber-500",
                  role === "MANAGER" && "text-blue-500",
                  role === "EMPLOYEE" && "text-emerald-500"
                )} />
                <p className="text-xs text-muted-foreground truncate">{role}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>

          {isDemoUser && (
            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full justify-center text-xs"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              Switch preview role
            </Button>
          )}
        </div>
      </aside>

      {/* Mobile "More" drawer */}
      {moreOpen && moreItems.length > 0 && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-sm">
          <div
            className="flex-1"
            onClick={() => setMoreOpen(false)}
          />
          <div className="rounded-t-2xl border-t border-border bg-card p-4 pb-8 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">More</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {moreItems.map((item) => {
                const isActive = pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition",
                      isActive
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border/60 bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    <span className="text-center leading-tight">{item.label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border/50 glass-nav">
        <div className="flex">
          {primaryMobile.map((l) => {
            const isActive = pathname?.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-all duration-200",
                  isActive ? "text-primary" : "text-muted-foreground",
                  "active:scale-95"
                )}
              >
                <l.icon className="h-5 w-5" />
                <span>{l.label}</span>
              </Link>
            );
          })}
          {moreItems.length > 0 && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={cn(
                "flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-all duration-200 active:scale-95",
                moreOpen ? "text-primary" : "text-muted-foreground"
              )}
            >
              <MoreHorizontal className="h-5 w-5" />
              <span>More</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
