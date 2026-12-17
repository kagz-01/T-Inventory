import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getSessionFromRequest } from "@/lib/auth-server";
import { supabaseAdmin } from "@/lib/supabase";
import { CompatLink as Link, redirect } from "@/lib/navigation-compat";
import GetStartedGuide from "@/components/GetStartedGuide";
import StatusBadge from "@/components/StatusBadge";
import { formatDistanceToNow } from "date-fns";
import { Role } from "@/types/dbEnums";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crown,
  Hammer,
  Inbox,
  ListTodo,
  Package,
  Plus,
  Settings,
  Shield,
  Target,
  UserPlus,
  Users,
} from "lucide-react";

const STALL_HOURS = 48;

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const loadDashboard = createServerFn({ method: "GET" }).handler(async () => {
  const session = await getSessionFromRequest();
  if (!session) redirect("/login");

  const user = session.user;
  if (user.role === Role.EMPLOYEE) {
    redirect("/tasks");
  }
  if (!user.organizationId) {
    return { noOrg: true as const };
  }

  const organizationId = user.organizationId;

  const [
    materialsRes,
    tasksRes,
    ordersRes,
    productionRes,
    leadsRes,
    membersRes,
    invitesRes,
  ] = await Promise.all([
    supabaseAdmin
      .from("materials")
      .select("id, name, category, unit, stockonhand, reorderthreshold")
      .eq("organizationid", organizationId),
    supabaseAdmin
      .from("sourcing_tasks")
      .select("id, title, status, priority, lastactivityat, assignedtoid")
      .eq("organizationid", organizationId)
      .not("status", "in", "(DISTRIBUTED,UNAVAILABLE)")
      .order("lastactivityat", { ascending: true }),
    supabaseAdmin
      .from("customer_orders")
      .select("id, ordernumber, customername, status, createdat")
      .eq("organizationid", organizationId)
      .not("status", "in", "(DELIVERED,CANCELLED)")
      .order("createdat", { ascending: false })
      .limit(6),
    supabaseAdmin
      .from("production_jobs")
      .select("id, title, status, duedate")
      .eq("organizationid", organizationId)
      .not("status", "in", "(COMPLETED,CANCELLED)")
      .order("createdat", { ascending: false })
      .limit(5),
    supabaseAdmin
      .from("leads")
      .select("id, fullname, brand, service, status, createdat")
      .eq("organizationid", organizationId)
      .eq("status", "new")
      .order("createdat", { ascending: false })
      .limit(5),
    supabaseAdmin
      .from("users")
      .select("id, name, active")
      .eq("organizationid", organizationId),
    supabaseAdmin
      .from("invites")
      .select("id", { count: "exact", head: true })
      .eq("organizationid", organizationId)
      .eq("status", "PENDING"),
  ]);

  const materials = materialsRes.data ?? [];
  const openTasks = tasksRes.data ?? [];
  const activeOrders = ordersRes.data ?? [];
  const activeJobs = productionRes.data ?? [];
  const newLeads = leadsRes.data ?? [];
  const members = membersRes.data ?? [];
  const pendingInviteCount = invitesRes.count ?? 0;

  let recentEvents: any[] = [];
  if (openTasks.length > 0) {
    const { data: eventsData } = await supabaseAdmin
      .from("task_events")
      .select("id, type, createdat, actor:users(id,name), task:sourcing_tasks(id,title)")
      .in(
        "taskid",
        openTasks.slice(0, 20).map((t) => t.id)
      )
      .order("createdat", { ascending: false })
      .limit(6);
    recentEvents = eventsData ?? [];
  }

  const lowStock = materials.filter(
    (m) => (m.stockonhand ?? 0) <= (m.reorderthreshold ?? 0)
  );
  const stallCutoff = Date.now() - STALL_HOURS * 60 * 60 * 1000;
  const stalledTasks = openTasks.filter(
    (t) => t.lastactivityat && new Date(t.lastactivityat).getTime() < stallCutoff
  );
  const urgentTasks = openTasks.filter((t) => t.priority === "HIGH");
  const activeMembers = members.filter((m) => m.active).length;

  return {
    noOrg: false as const,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    isAdmin: user.role === Role.ADMIN,
    openTasks,
    urgentTasks,
    stalledTasks,
    lowStock,
    activeOrders,
    activeJobs,
    newLeads,
    activeMembers,
    totalMembers: members.length,
    pendingInviteCount,
    recentEvents,
  };
});

function DashboardPage() {
  const data = Route.useLoaderData();

  if (data.noOrg) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="rounded-2xl border border-border bg-card p-8 max-w-md text-center shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted mx-auto mb-4">
            <Inbox className="h-6 w-6 text-muted-foreground" />
          </div>
          <h1 className="text-lg font-bold mb-2">Almost there</h1>
          <p className="text-sm text-muted-foreground">
            Your account isn&apos;t attached to an organization yet. Ask your
            admin to confirm your invite, then sign out and back in.
          </p>
        </div>
      </div>
    );
  }

  const {
    user,
    isAdmin,
    openTasks,
    urgentTasks,
    stalledTasks,
    lowStock,
    activeOrders,
    activeJobs,
    newLeads,
    activeMembers,
    totalMembers,
    pendingInviteCount,
    recentEvents,
  } = data;

  const greeting = getGreeting();
  const firstName = user.name?.split(" ")[0] || (isAdmin ? "Boss" : "Manager");

  const attentionItems = [
    newLeads.length > 0 && {
      label: `${newLeads.length} new incoming lead${newLeads.length > 1 ? "s" : ""}`,
      href: "/leads",
      tone: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/30",
      icon: Target,
    },
    lowStock.length > 0 && {
      label: `${lowStock.length} material${lowStock.length > 1 ? "s" : ""} low on stock`,
      href: "/materials",
      tone: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30",
      icon: Package,
    },
    stalledTasks.length > 0 && {
      label: `${stalledTasks.length} task${stalledTasks.length > 1 ? "s" : ""} stalled >48h`,
      href: "/tasks",
      tone: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30",
      icon: Clock,
    },
    pendingInviteCount > 0 && {
      label: `${pendingInviteCount} pending team invite${pendingInviteCount > 1 ? "s" : ""}`,
      href: "/employees",
      tone: "text-muted-foreground bg-muted/60 border-border",
      icon: Users,
    },
  ].filter(Boolean) as {
    label: string;
    href: string;
    tone: string;
    icon: React.ElementType;
  }[];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Clean Overview Header + Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground mb-2">
            {isAdmin ? (
              <Crown className="h-3 w-3 text-amber-500" />
            ) : (
              <Shield className="h-3 w-3 text-blue-500" />
            )}
            <span>{isAdmin ? "Admin Overview" : "Manager Overview"}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Live snapshot of orders, production, stock, and team activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            New Order
          </Link>
          <Link
            href="/tasks"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold transition hover:bg-muted/60"
          >
            <ListTodo className="h-3.5 w-3.5" />
            New Task
          </Link>
          <Link
            href="/employees"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold transition hover:bg-muted/60"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Invite
          </Link>
          {isAdmin && (
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:text-foreground hover:bg-muted/60"
              aria-label="Settings"
            >
              <Settings className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* 2. Onboarding Prompt (only when team < 2) */}
      {totalMembers + pendingInviteCount < 2 && (
        <GetStartedGuide
          memberCount={totalMembers}
          pendingInviteCount={pendingInviteCount}
        />
      )}

      {/* 3. TouchDesk-style Attention / Alarms Strip */}
      <section aria-label="Attention required">
        {attentionItems.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/80 bg-card p-3">
            <span className="inline-flex items-center gap-1.5 px-2 text-xs font-bold text-foreground">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              Needs attention
            </span>
            {attentionItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85 ${item.tone}`}
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
                <ArrowRight className="h-3 w-3" />
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            All operations running smoothly — no low stock or stalled tasks.
          </div>
        )}
      </section>

      {/* 4. 4 Clickable KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link
          href="/orders"
          className="group rounded-2xl border border-border/80 bg-card p-4 transition hover:border-primary/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Active Orders</span>
            <ClipboardList className="h-4 w-4 group-hover:text-primary transition-colors" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight">
            {activeOrders.length}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {newLeads.length > 0 ? `${newLeads.length} new leads` : "Pipeline clear"}
          </p>
        </Link>

        <Link
          href="/tasks"
          className="group rounded-2xl border border-border/80 bg-card p-4 transition hover:border-primary/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Open Tasks</span>
            <ListTodo className="h-4 w-4 group-hover:text-primary transition-colors" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight">
            {openTasks.length}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {urgentTasks.length > 0
              ? `${urgentTasks.length} high priority`
              : "No urgent blockers"}
          </p>
        </Link>

        <Link
          href="/materials"
          className="group rounded-2xl border border-border/80 bg-card p-4 transition hover:border-primary/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Low Stock</span>
            <Package className="h-4 w-4 group-hover:text-primary transition-colors" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight">
            {lowStock.length}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {lowStock.length > 0 ? "Reorder needed" : "Stock levels healthy"}
          </p>
        </Link>

        <Link
          href="/employees"
          className="group rounded-2xl border border-border/80 bg-card p-4 transition hover:border-primary/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Active Team</span>
            <Users className="h-4 w-4 group-hover:text-primary transition-colors" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight">
            {activeMembers}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {pendingInviteCount > 0
              ? `${pendingInviteCount} pending invite${pendingInviteCount > 1 ? "s" : ""}`
              : "All invites accepted"}
          </p>
        </Link>
      </section>

      {/* 5. Two-Column Actionable Workspace */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Active Production & Open Tasks */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Hammer className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-bold">Active Production</h2>
              </div>
              <Link
                href="/production"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </div>
            {activeJobs.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No active production jobs right now.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {activeJobs.map((job: any) => (
                  <Link
                    key={job.id}
                    href={`/production/${job.id}`}
                    className="flex items-center justify-between py-2.5 text-sm hover:bg-muted/40 -mx-2 px-2 rounded-lg transition"
                  >
                    <span className="font-medium truncate pr-3">{job.title}</span>
                    <StatusBadge status={job.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-bold">Low Stock Materials</h2>
              </div>
              <Link
                href="/materials"
                className="text-xs font-medium text-primary hover:underline"
              >
                Manage stock
              </Link>
            </div>
            {lowStock.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                All materials are above reorder thresholds.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {lowStock.slice(0, 5).map((m: any) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{m.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Min {m.reorderthreshold ?? 0} {m.unit}
                      </p>
                    </div>
                    <span className="rounded-lg bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                      {m.stockonhand ?? 0} {m.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Incoming Leads & Recent Activity */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-blue-500" />
                <h2 className="text-sm font-bold">Incoming Leads</h2>
              </div>
              <Link
                href="/leads"
                className="text-xs font-medium text-primary hover:underline"
              >
                Open leads
              </Link>
            </div>
            {newLeads.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No new leads waiting for conversion.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {newLeads.map((lead: any) => (
                  <Link
                    key={lead.id}
                    href="/leads"
                    className="flex items-center justify-between py-2.5 text-sm hover:bg-muted/40 -mx-2 px-2 rounded-lg transition"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="font-medium truncate">{lead.fullname}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {[lead.service, lead.brand].filter(Boolean).join(" · ") ||
                          "Website / TouchDesk enquiry"}
                      </p>
                    </div>
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {lead.createdat
                        ? formatDistanceToNow(new Date(lead.createdat), {
                            addSuffix: true,
                          })
                        : "New"}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">Recent Activity</h2>
              <Link
                href="/tasks"
                className="text-xs font-medium text-primary hover:underline"
              >
                All tasks
              </Link>
            </div>
            {recentEvents.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No recent task activity yet.
              </p>
            ) : (
              <div className="space-y-3">
                {recentEvents.map((e: any) => (
                  <div key={e.id} className="flex items-start gap-3 text-xs">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted font-semibold">
                      {e.actor?.name?.[0] || "U"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug">
                        <span className="font-semibold">
                          {e.actor?.name || "Team"}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          {String(e.type || "")
                            .replace(/_/g, " ")
                            .toLowerCase()}
                        </span>
                        {e.task?.id && (
                          <>
                            {" on "}
                            <Link
                              href={`/tasks/${e.task.id}`}
                              className="font-medium text-primary hover:underline"
                            >
                              {e.task.title}
                            </Link>
                          </>
                        )}
                      </p>
                      {e.createdat && (
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {formatDistanceToNow(new Date(e.createdat), {
                            addSuffix: true,
                          })}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/dashboard")({
  loader: () => loadDashboard(),
  component: DashboardPage,
});
