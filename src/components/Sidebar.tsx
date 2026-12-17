"use client";

import { CompatImage as Image } from "@/lib/navigation-compat";
import { CompatLink as Link } from "@/lib/navigation-compat";
import { useCompatPathname as usePathname } from "@/lib/navigation-compat";
import { useSession, signOutApp as signOut } from "@/lib/auth-client";
import { useEffect, useMemo, useState } from "react";
import { CompatImage as Image, CompatLink as Link, useCompatPathname as usePathname } from "@/lib/navigation-compat";
import { signOutApp as signOut, useSession } from "@/lib/auth-client";
import { getDefaultRouteForRole } from "@/lib/role-routing";
import { useTheme } from "next-themes";
import {
  BarChart3,
  Briefcase,
  Building2,
  ChevronRight,
  ClipboardList,
  Crown,
  FileSpreadsheet,
  FolderKanban,
  Hammer,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Moon,
  MoreHorizontal,
  Package,
  Truck,
  Users,
  PanelLeft,
  PanelLeftClose,
  Search,
  Settings,
  LogOut,
  Shield,
  Store,
  Sun,
  Moon,
  Target,
  Search,
  ClipboardList,
  Hammer,
  BarChart3,
  Crown,
  Shield,
  Truck,
  UserCheck,
  Building2,
  MoreHorizontal,
  Users,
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
type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  roles: string[];
};

type NavGroup = {
  id: string;
  label: string;
  icon: React.ElementType;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    id: "orders",
    label: "Orders & Pipeline",
    icon: ClipboardList,
    items: [
      { href: "/orders", label: "Orders", icon: ClipboardList, roles: ["ADMIN", "MANAGER"] },
      { href: "/leads", label: "Leads", icon: Target, roles: ["ADMIN", "MANAGER"] },
      { href: "/projects", label: "Projects", icon: FolderKanban, roles: ["ADMIN", "MANAGER"] },
    ],
  },
  {
    id: "production",
    label: "Production & Work",
    icon: Hammer,
    items: [
      { href: "/production", label: "Production", icon: Hammer, roles: ["ADMIN", "MANAGER"] },
      { href: "/tasks", label: "Tasks", icon: ListTodo, roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
    ],
  },
  {
    id: "inventory",
    label: "Inventory & Sourcing",
    icon: Package,
    items: [
      { href: "/materials", label: "Materials", icon: Package, roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
      { href: "/suppliers", label: "Suppliers", icon: Truck, roles: ["ADMIN", "MANAGER", "EMPLOYEE"] },
      { href: "/suppliers/purchase-orders", label: "Purchase Orders", icon: FileSpreadsheet, roles: ["ADMIN", "MANAGER"] },
      { href: "/vendors", label: "Vendors", icon: Store, roles: ["ADMIN", "MANAGER"] },
    ],
  },
  {
    id: "company",
    label: "Team & Admin",
    icon: Shield,
    items: [
      { href: "/clients", label: "Reference Library", icon: Building2, roles: ["ADMIN", "MANAGER"] },
      { href: "/employees", label: "Team & Invites", icon: Users, roles: ["ADMIN", "MANAGER"] },
      { href: "/reports", label: "Reports", icon: BarChart3, roles: ["ADMIN", "MANAGER"] },
      { href: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN"] },
    ],
  },
];

const mobilePrimaryTabs: Record<string, { href: string; label: string; icon: React.ElementType }[]> = {
const MOBILE_PRIMARY_TABS: Record<string, { href: string; label: string; icon: React.ElementType }[]> = {
  ADMIN: [
    { href: "/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/orders", label: "Orders", icon: ClipboardList },
    { href: "/production", label: "Production", icon: Hammer },
    { href: "/materials", label: "Stock", icon: Package },
  ],
  MANAGER: [
    { href: "/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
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
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <Button variant="ghost" size="icon" className="h-8 w-8" />;
    return <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl border border-border/60" />;
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8"
      className="h-9 w-9 rounded-xl border border-border/60"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      aria-label="Toggle theme"
    >
      <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}

export default function Sidebar() {
export default function Sidebar({
  collapsed = false,
  onToggleCollapse = () => {},
}: {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [moreOpen, setMoreOpen] = useState(false);
  const role = (session?.user as any)?.role || "EMPLOYEE";
  const isDemoUser = isDemoEmail(session?.user?.email);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    orders: true,
    production: true,
    inventory: true,
    company: false,
  });

  const role = session?.user?.role || "EMPLOYEE";

  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((item) => item.roles.includes(role)),
      })).filter((g) => g.items.length > 0),
    [role]
  );

  // Auto-open the group containing the active route
  useEffect(() => {
    for (const group of visibleGroups) {
      if (
        group.items.some(
          (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
        )
      ) {
        setOpenGroups((prev) => (prev[group.id] ? prev : { ...prev, [group.id]: true }));
      }
    }
  }, [pathname, visibleGroups]);

  if (!session?.user) return null;

  const RoleIcon = roleIcons[role] || UserCheck;
  const homeRoute = getDefaultRouteForRole(role);
  const primaryMobile = mobilePrimaryTabs[role] || mobilePrimaryTabs.EMPLOYEE;
  const isOverviewActive = pathname === homeRoute;
  const primaryMobile = MOBILE_PRIMARY_TABS[role] || MOBILE_PRIMARY_TABS.EMPLOYEE;
  const primaryHrefs = new Set(primaryMobile.map((t) => t.href));
  const moreItems = navItems.filter(
    (item) => item.roles.includes(role) && !primaryHrefs.has(item.href)
  );
  const showMoreButton = role !== "EMPLOYEE";

  function toggleGroup(id: string) {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 z-40 h-screen w-[240px] flex-col border-r border-border/50 glass-nav">
        {/* Logo */}
        <div className="flex h-14 items-center border-b border-border/50 px-4">
          <Link href={homeRoute} className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-border bg-background/90 shadow-sm transition-all duration-300 group-hover:shadow-md group-hover:shadow-primary/20">
              <img
      {/* Desktop Sidebar (TouchDesk-style collapsible grouped nav) */}
      <aside
        className={cn(
          "hidden md:flex fixed left-0 top-0 z-40 h-screen flex-col border-r border-border/60 bg-card/95 backdrop-blur-xl transition-all duration-200",
          collapsed ? "w-0 overflow-hidden border-r-0" : "w-[252px]"
        )}
      >
        {/* Brand Header + Collapse Toggle */}
        <div className="flex h-14 items-center justify-between border-b border-border/50 px-4">
          <Link href={homeRoute} className="flex items-center gap-2.5 group min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-background shadow-sm">
              <Image
                src="/logo/logo.png"
                alt="Touchline logo"
                alt="Touchline Inventory"
                width={32}
                height={32}
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-sm font-semibold tracking-tight font-display">Touchline</span>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight truncate">Touchline</p>
              <p className="text-[10px] text-muted-foreground truncate">Inventory &amp; Ops</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        {/* Search trigger */}
        {/* Quick Search */}
        <div className="px-3 pt-3">
          <button
            className="flex w-full items-center gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-sm text-muted-foreground transition-all duration-300 hover:bg-muted/60 hover:border-border"
            type="button"
            className="flex w-full items-center gap-2 rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs text-muted-foreground transition hover:bg-muted/60 hover:text-foreground"
            onClick={() => {
              document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
            }}
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">Search...</span>
            <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border border-border/50 bg-muted/50 px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
              <span className="text-xs">Ctrl</span>K
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1 text-left">Quick search...</span>
            <kbd className="hidden rounded border border-border/60 bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
              ⌘K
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
        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
          {/* Pinned Overview / Home */}
          <Link
            href={homeRoute}
            className={cn(
              "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
              isOverviewActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-foreground/85 hover:bg-muted/60 hover:text-foreground"
            )}
          >
            {role === "EMPLOYEE" ? (
              <ListTodo className="h-4 w-4 shrink-0" />
            ) : (
              <LayoutDashboard className="h-4 w-4 shrink-0" />
            )}
            <span>{role === "EMPLOYEE" ? "My Tasks" : "Overview"}</span>
          </Link>

          {/* Collapsible Groups */}
          <div className="space-y-1 pt-2 border-t border-border/50">
            {visibleGroups.map((group) => {
              const isOpen = !!openGroups[group.id];
              const hasActiveChild = group.items.some(
                (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
              );
              const GroupIcon = group.icon;

              return (
                <div key={group.id} className="rounded-xl">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-300",
                      isActive
                        ? "nav-active"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      "w-full flex items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] transition-colors",
                      hasActiveChild && !isOpen
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50 font-semibold"
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <GroupIcon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{group.label}</span>
                    </div>
                    <ChevronRight
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                        isOpen ? "rotate-90 text-primary" : "text-muted-foreground/60"
                      )}
                    />
                  </button>

                  {isOpen && (
                    <div className="ml-4 pl-3 border-l border-border/60 space-y-0.5 py-1">
                      {group.items.map((item) => {
                        const active =
                          pathname === item.href || pathname.startsWith(`${item.href}/`);
                        const ItemIcon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                              "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                              active
                                ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted/50 font-medium"
                            )}
                          >
                            <ItemIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Bottom section */}
        {/* Bottom User / Role Footer */}
        <div className="border-t border-border/50 px-3 py-3">
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{session.user.name}</p>
              <div className="flex items-center gap-1">
                <RoleIcon className={cn(
                  "h-3 w-3",
          <div className="flex items-center gap-2.5 rounded-xl bg-muted/40 px-2.5 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background border border-border/60">
              <RoleIcon
                className={cn(
                  "h-4 w-4",
                  role === "ADMIN" && "text-amber-500",
                  role === "MANAGER" && "text-blue-500",
                  role === "EMPLOYEE" && "text-emerald-500"
                )} />
                <p className="text-xs text-muted-foreground truncate">{role}</p>
              </div>
                )}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate">
                {session.user.name || session.user.email}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">
                {role}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
              onClick={() => signOut("/login")}
              aria-label="Sign out"
              title="Sign out"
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
      {/* Mobile Full Grouped Drawer ("More") */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-sm">
          <div
            className="flex-1"
            onClick={() => setMoreOpen(false)}
          />
          <div className="rounded-t-2xl border-t border-border bg-card p-4 pb-8 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">More</span>
          <div className="flex-1" onClick={() => setMobileDrawerOpen(false)} />
          <div className="max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-border bg-card p-5 pb-8 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <RoleIcon className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-bold leading-tight">
                    {session.user.name || session.user.email}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {role}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                onClick={() => setMobileDrawerOpen(false)}
                className="rounded-xl border border-border/60 p-2 text-muted-foreground hover:bg-muted"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {moreItems.map((item) => {
                const isActive = pathname?.startsWith(item.href);

            <div className="space-y-4">
              {visibleGroups.map((group) => {
                const remaining = group.items.filter((i) => !primaryHrefs.has(i.href));
                if (remaining.length === 0) return null;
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
                  <div key={group.id}>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {remaining.map((item) => {
                        const active =
                          pathname === item.href || pathname.startsWith(`${item.href}/`);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileDrawerOpen(false)}
                            className={cn(
                              "flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition",
                              active
                                ? "border-primary/40 bg-primary/10 text-primary font-semibold"
                                : "border-border/60 bg-background text-muted-foreground hover:text-foreground"
                            )}
                          >
                            <item.icon className="h-5 w-5" />
                            <span className="text-center leading-tight">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">

            <div className="mt-5 flex items-center justify-between border-t border-border/60 pt-4">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                onClick={() => signOut("/login")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs font-semibold text-destructive"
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
      {/* Mobile Bottom Tab Bar (Thumb-friendly, active top pill) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border/60 bg-card/95 backdrop-blur-xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex">
          {primaryMobile.map((l) => {
            const isActive = pathname?.startsWith(l.href);
            const isActive = pathname === l.href || pathname.startsWith(`${l.href}/`);
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMoreOpen(false)}
                onClick={() => setMobileDrawerOpen(false)}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-all duration-200",
                  isActive ? "text-primary" : "text-muted-foreground",
                  "active:scale-95"
                  "relative flex flex-1 flex-col items-center justify-center gap-0.5 min-h-[60px] py-1.5 text-[11px] font-medium transition-colors active:scale-95",
                  isActive ? "text-primary font-bold" : "text-muted-foreground"
                )}
              >
                <l.icon className="h-5 w-5" />
                {isActive && (
                  <span
                    className="absolute top-1.5 h-1 w-5 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                )}
                <l.icon className="h-5 w-5 mt-1" />
                <span>{l.label}</span>
              </Link>
            );
          })}
          {moreItems.length > 0 && (
          {showMoreButton && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              onClick={() => setMobileDrawerOpen((v) => !v)}
              className={cn(
                "flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-all duration-200 active:scale-95",
                moreOpen ? "text-primary" : "text-muted-foreground"
                "relative flex flex-1 flex-col items-center justify-center gap-0.5 min-h-[60px] py-1.5 text-[11px] font-medium transition-colors active:scale-95",
                mobileDrawerOpen ? "text-primary font-bold" : "text-muted-foreground"
              )}
            >
              <MoreHorizontal className="h-5 w-5" />
              <MoreHorizontal className="h-5 w-5 mt-1" />
              <span>More</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
