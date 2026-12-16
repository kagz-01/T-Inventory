import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Crown,
  Shield,
  UserCheck,
  Lock,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { getDefaultRouteForRole } from "@/lib/role-routing";

export default async function LandingPage() {
  const session = await getServerSession(authOptions);
  if (session) {
    redirect(getDefaultRouteForRole((session.user as any)?.role));
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-border bg-background shadow-sm">
              <img
                src="/logo/logo.png"
                alt="Touchline"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-base font-semibold tracking-tight">
              Touchline Inventory
            </span>
          </div>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition hover:opacity-90"
          >
            Sign in
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Main Hero */}
      <main className="flex-1 flex items-center">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-24">
          <div className="max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border/80 bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Lock className="h-3.5 w-3.5 text-primary" />
              Invite-Only Multi-Tenant Workspace
            </div>

            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              Inventory, sourcing &amp; production—organized by role.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              One unified workspace for Touchline operations. Admins invite team
              members, and every person signs in with Google or email to land
              directly in the tabs built for their role.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
              >
                Sign in to Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Layers className="h-3.5 w-3.5" />
                Need access? Ask your organization admin for an invite link.
              </span>
            </div>
          </div>

          {/* Role-Based Experience Strip */}
          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/70 bg-card/60 p-5">
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
                <Crown className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-semibold">Admin / Boss</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Full control over organization settings, team invites, reports,
                orders, and inventory.
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-foreground/80">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Lands on Dashboard
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-card/60 p-5">
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                <Shield className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-semibold">Manager</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Oversee orders, production, suppliers, team tasks, and
                operational reports.
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-foreground/80">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Lands on Dashboard
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-card/60 p-5">
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                <UserCheck className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-semibold">Production &amp; Staff</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Focused view of assigned tasks, materials stock, and supplier
                pickups—zero clutter.
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-foreground/80">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Lands on Tasks
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
