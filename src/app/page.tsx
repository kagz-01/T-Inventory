import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  Package,
  Search,
  Users,
  BarChart3,
  Truck,
  CheckCircle2,
  ArrowRight,
  Layers,
  Zap,
  Shield,
  Crown,
  UserCheck,
  Play,
  Sparkles,
} from "lucide-react";

export default async function LandingPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full items-center justify-between px-6 lg:px-10 xl:px-16">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-border bg-background/90 shadow-sm">
              <img
                src="/logo/logo.png"
                alt="Touchline logo"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-lg font-semibold tracking-tight">Touchline</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="btn-ghost text-sm"
            >
              Sign in
            </Link>
            <Link href="/login" className="btn-primary text-sm">
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.18),transparent_32%),radial-gradient(circle_at_70%_20%,_rgba(59,130,246,0.14),transparent_30%),linear-gradient(to_bottom,_rgba(0,0,0,0),_rgba(0,0,0,0.02))]" />
        <div className="relative mx-auto max-w-7xl px-6 pb-16 pt-16 sm:pt-20 lg:px-10 xl:px-16">
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="max-w-2xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur">
                <Zap className="h-3.5 w-3.5 text-primary" />
                Built for multi-tenant signage & branding operations
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-6xl lg:text-7xl">
                One workspace for every
                <span className="mt-2 block bg-gradient-to-r from-primary via-amber-400 to-brand-400 bg-clip-text text-transparent">
                  site, supplier, and team
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
                From sourcing and inventory to production and delivery, Touchline brings your
                operations into one clear story: faster decisions, fewer losses, and a smoother
                handoff between leadership, managers, and the field team.
              </p>

              <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row">
                <Link href="/login" className="btn-primary h-12 px-8 text-base">
                  Launch workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="#features" className="btn-ghost h-12 px-8 text-base">
                  See how it works
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap gap-6 text-sm text-muted-foreground">
                <div>
                  <div className="text-xl font-bold text-foreground">24/7</div>
                  <div>Live visibility</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-foreground">3 roles</div>
                  <div>Clear access</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-foreground">1 system</div>
                  <div>One operation</div>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="absolute -left-6 top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
              <div className="absolute -right-4 bottom-6 h-52 w-52 rounded-full bg-sky-500/10 blur-3xl" />

              <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/80 p-4 shadow-[0_30px_80px_rgba(0,0,0,0.18)] backdrop-blur-sm">
                <div className="rounded-2xl border border-border/60 bg-background/80 p-4">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Operations overview</p>
                      <h3 className="mt-1 text-lg font-semibold">Touchline workspace</h3>
                    </div>
                    <div className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      live
                    </div>
                  </div>

                  <div className="space-y-4">
                    {[
                      { label: "Inventory health", value: "94%", tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
                      { label: "Open sourcing tasks", value: "18", tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
                      { label: "Pending vendors", value: "06", tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-border/60 bg-muted/40 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">{item.label}</span>
                          <span className={`rounded-full px-2 py-1 text-xs font-semibold ${item.tone}`}>{item.value}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3">
                    {[
                      { label: "Admin", tone: "bg-primary/10 text-primary" },
                      { label: "Manager", tone: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
                      { label: "Employee", tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
                    ].map((role) => (
                      <div key={role.label} className={`rounded-xl px-3 py-2 text-center text-xs font-semibold ${role.tone}`}>
                        {role.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Logos / Social proof strip */}
      <section className="border-y bg-muted/30">
        <div className="w-full px-6 py-8 lg:px-10 xl:px-16">
          <p className="text-center text-sm font-medium text-muted-foreground mb-6">
            Trusted by teams managing complex material workflows
          </p>
          <div className="flex items-center justify-center gap-8 sm:gap-12 opacity-40">
            {["Touchline", "BrandsCo", "SignPro", "PrintHub", "MediaFlow"].map((name) => (
              <span key={name} className="text-sm font-semibold tracking-wide text-foreground">
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="w-full py-24 sm:py-32 px-6 lg:px-10 xl:px-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Everything your team needs
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            One platform to source, brand, track, and deliver. No more spreadsheets,
            sticky notes, or lost WhatsApp messages.
          </p>
        </div>

        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Layers,
              title: "Task Pipeline",
              description:
                "12-stage workflow from sourcing to distribution. Every task tracked, nothing falls through the cracks.",
            },
            {
              icon: Package,
              title: "Material Catalogue",
              description:
                "Inventory with stock levels, reorder alerts, and supplier links. Know exactly what you have.",
            },
            {
              icon: Truck,
              title: "Vendor Network",
              description:
                "Sourcing and branding partners in one directory. Track pricing, lead times, and reliability.",
            },
            {
              icon: Users,
              title: "Team Management",
              description:
                "Invite-only access with Admin, Manager, and Employee roles. Everyone sees what they need.",
            },
            {
              icon: Search,
              title: "Photo Tracking",
              description:
                "Upload samples, artwork, proofs, and delivery photos. Full visual documentation trail.",
            },
            {
              icon: BarChart3,
              title: "Dashboard Insights",
              description:
                "Real-time KPIs, low stock alerts, stalled task warnings. Make decisions, not guesses.",
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="group rounded-xl border bg-card p-6 shadow-sm transition-all hover:shadow-md hover:border-primary/20"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <feature.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-foreground">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y bg-muted/30">
        <div className="w-full px-6 py-24 sm:py-32 lg:px-10 xl:px-16">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Up and running in minutes
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              No complex setup. No training required. Just sign in and go.
            </p>
          </div>

          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "1",
                title: "Boss signs in",
                description: "First sign-in with Google creates your organization automatically.",
              },
              {
                step: "2",
                title: "Invite your team",
                description: "Admin invites managers. Managers invite field staff. Everyone gets an email.",
              },
              {
                step: "3",
                title: "Set up catalogue",
                description: "Add materials, vendors, and pricing. Or import from a spreadsheet.",
              },
              {
                step: "4",
                title: "Start sourcing",
                description: "Create tasks, assign to team, and track through the full pipeline.",
              },
            ].map((item, i) => (
              <div key={item.step} className="relative text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold text-lg">
                  {item.step}
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
                {i < 3 && (
                  <div className="absolute left-[calc(50%+2.5rem)] top-6 hidden h-px w-[calc(100%-5rem)] bg-border lg:block" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="w-full px-6 py-24 sm:py-32 lg:px-10 xl:px-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Built for your workflow
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Whether you&apos;re sourcing branded merchandise, coordinating event materials,
            or managing government tenders.
          </p>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-3">
          {[
            {
              icon: Shield,
              title: "Corporate Branding",
              description:
                "Manage company merchandise, branded apparel, and promotional materials at scale.",
            },
            {
              icon: Zap,
              title: "Event Management",
              description:
                "Coordinate materials for conferences, exhibitions, and special events across venues.",
            },
            {
              icon: BarChart3,
              title: "Government Tenders",
              description:
                "Track large-scale procurement with multiple vendors, recipients, and compliance requirements.",
            },
          ].map((useCase) => (
            <div
              key={useCase.title}
              className="rounded-xl border bg-card p-8 text-center shadow-sm"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <useCase.icon className="h-6 w-6 text-foreground" />
              </div>
              <h3 className="mt-5 text-lg font-semibold text-foreground">{useCase.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {useCase.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works — Roles */}
      <section className="border-y bg-muted/30">
        <div className="w-full px-6 py-24 sm:py-32 lg:px-10 xl:px-16">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Built around your team
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              One platform, three roles. Everyone sees what they need — nothing more, nothing less.
            </p>
          </div>

          <div className="mt-16 grid gap-8 sm:grid-cols-3">
            {[
              {
                icon: Crown,
                title: "Boss (Admin)",
                color: "text-amber-600 dark:text-amber-400",
                bg: "bg-amber-50 dark:bg-amber-950/30",
                borderColor: "border-amber-200 dark:border-amber-800",
                steps: [
                  "Sign in first with Google — your email is pre-registered",
                  "Your organization is created automatically",
                  "Invite managers by email from the Team page",
                  "Full access to settings, billing, and all features",
                ],
              },
              {
                icon: Shield,
                title: "Manager",
                color: "text-blue-600 dark:text-blue-400",
                bg: "bg-blue-50 dark:bg-blue-950/30",
                borderColor: "border-blue-200 dark:border-blue-800",
                steps: [
                  "Receive an invite email from your admin",
                  "Sign in with Google or set a password",
                  "Invite team members and assign tasks",
                  "Manage projects, vendors, and materials",
                ],
              },
              {
                icon: UserCheck,
                title: "Team Member",
                color: "text-emerald-600 dark:text-emerald-400",
                bg: "bg-emerald-50 dark:bg-emerald-950/30",
                borderColor: "border-emerald-200 dark:border-emerald-800",
                steps: [
                  "Receive an invite email from your manager",
                  "Sign in with the password you were given",
                  "View and update your assigned tasks",
                  "Upload photos and track progress",
                ],
              },
            ].map((role) => {
              const Icon = role.icon;
              return (
                <div
                  key={role.title}
                  className={`rounded-xl border-2 ${role.borderColor} bg-card p-8`}
                >
                  <div className={`flex h-12 w-12 items-center justify-center rounded-full ${role.bg}`}>
                    <Icon className={`h-6 w-6 ${role.color}`} />
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-foreground">{role.title}</h3>
                  <ul className="mt-4 space-y-3">
                    {role.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                        <CheckCircle2 className={`h-4 w-4 mt-0.5 shrink-0 ${role.color}`} />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Operations Overview Demo */}
      <section className="w-full px-6 py-24 sm:py-32 lg:px-10 xl:px-16 bg-gradient-to-b from-background via-primary/5 to-background">
        <div className="mx-auto max-w-4xl">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-4 py-2 text-xs font-medium text-primary mb-4">
              <Sparkles className="h-3.5 w-3.5" />
              Live Dashboard
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              See All Three Dashboards in Action
            </h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              Watch how Admin, Manager, and Employee views auto-rotate every 5 seconds.
              Perfect for office displays or executive monitoring.
            </p>
          </div>

          <div className="rounded-2xl border border-border/50 overflow-hidden bg-muted/20 backdrop-blur-sm hover:border-primary/30 transition-colors">
            <div className="aspect-video bg-black/40 flex items-center justify-center relative group cursor-pointer">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative text-center">
                <Play className="h-16 w-16 text-primary/40 mx-auto mb-4 group-hover:text-primary/60 transition-colors" />
                <p className="text-foreground font-semibold mb-2">Live Operations Overview</p>
                <p className="text-sm text-muted-foreground">Auto-rotating role-based dashboards</p>
              </div>
            </div>
            <div className="p-6 border-t border-border/50 bg-gradient-to-b from-muted/20 to-transparent">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Admin View", icon: Crown, color: "text-amber-600" },
                  { label: "Manager View", icon: Users, color: "text-blue-600" },
                  { label: "Employee View", icon: UserCheck, color: "text-emerald-600" },
                ].map(({ label, icon: Icon, color }) => (
                  <div key={label} className="text-center">
                    <Icon className={`h-5 w-5 ${color} mx-auto mb-2`} />
                    <p className="text-xs font-medium">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/operations-overview"
              className="btn-primary h-12 px-8 text-base"
            >
              View Live Demo
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="btn-ghost h-12 px-8 text-base"
            >
              Sign In to Your Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t">
        <div className="w-full px-6 py-24 sm:py-32 lg:px-10 xl:px-16">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Ready to streamline your workflow?
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              The boss signs in first with Google to set up the organization. Then invite your
              team — managers and employees join in seconds.
            </p>
            <div className="mt-8">
              <Link href="/login" className="btn-primary h-12 px-8 text-base">
                Boss? Sign in to get started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-muted/30">
        <div className="mx-auto flex w-full flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row lg:px-10 xl:px-16">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded bg-primary">
              <Package className="h-3 w-3 text-primary-foreground" />
            </div>
            <span className="text-sm font-medium">Touchline Inventory</span>
          </div>
          <div className="flex gap-6 text-sm text-muted-foreground">
            <a href="#" className="hover:text-foreground transition-colors">Privacy</a>
            <a href="#" className="hover:text-foreground transition-colors">Terms</a>
            <a href="#" className="hover:text-foreground transition-colors">Support</a>
          </div>
          <p className="text-xs text-muted-foreground">
            &copy; 2026 Touchline. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
