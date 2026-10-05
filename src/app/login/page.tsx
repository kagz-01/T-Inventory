"use client";

import Image from "next/image";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, Building2, CheckCircle2, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

function LoginCard() {
  const params = useSearchParams();
  const router = useRouter();
  const denied = params.get("error") === "AccessDenied";

  async function handleDemoLogin(email: string, password: string) {
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (result?.ok) {
      router.push("/dashboard");
      return;
    }

    router.push("/login?error=AccessDenied");
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(245,158,11,0.15),transparent_30%),radial-gradient(circle_at_bottom_right,_rgba(59,130,246,0.12),transparent_25%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl items-center justify-center px-4 py-12 lg:px-8">
        <div className="grid w-full overflow-hidden rounded-[28px] border border-border/80 bg-card/80 shadow-[0_30px_90px_rgba(0,0,0,0.18)] backdrop-blur-xl lg:grid-cols-[1.1fr_0.9fr]">
          <div className="relative overflow-hidden border-b border-border/80 bg-[linear-gradient(135deg,rgba(245,158,11,0.1),rgba(15,23,42,0.02),rgba(59,130,246,0.08))] p-8 lg:border-b-0 lg:border-r lg:p-10">
            <div className="absolute -left-12 top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
            <div className="absolute bottom-0 right-0 h-52 w-52 rounded-full bg-sky-500/10 blur-3xl" />

            <div className="relative">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-border bg-background/80 shadow-sm">
                  <Image
                    src="/logo/logo.png"
                    alt="Touchline logo"
                    width={36}
                    height={36}
                    priority
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="text-lg font-semibold tracking-tight">Touchline</span>
              </div>

              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Built for modern multi-tenant operations
              </div>

              <h1 className="max-w-md text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Your workspace, your rules, your operating story.
              </h1>

              <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
                Separate leadership, management, and team workflows without cluttering one screen.
                One platform, clear access, and a clean path for every person in the organisation.
              </p>

              <div className="mt-8 space-y-4">
                {[
                  "Create and manage your organization in minutes",
                  "Give managers a clear operating view and team members a focused workflow",
                  "Keep inventory, sourcing, and delivery visible without role confusion",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/50 p-3">
                    <div className="mt-0.5 rounded-full bg-emerald-500/10 p-1 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-sm text-muted-foreground">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 lg:p-10">
            <div className="mx-auto max-w-md">
              <div className="mb-8 text-center">
                <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">Access your workspace</p>
                <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground">Welcome back</h2>
              </div>

              {denied && (
                <div className="mb-5 space-y-3">
                  <div className="flex gap-3 rounded-xl border border-amber-500/20 bg-amber-50/5 dark:bg-amber-950/10 p-3.5">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-500 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-semibold text-amber-900 dark:text-amber-200">Access not found</p>
                      <p className="text-sm text-amber-800/75 dark:text-amber-300/75 mt-1">
                        Your email doesn't have an active invitation. Touchline is invite-only to keep your workspace secure.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/50 bg-muted/40 p-3 text-sm">
                    <p className="font-medium mb-2">What to do:</p>
                    <ul className="space-y-1.5 text-muted-foreground text-sm">
                      <li>• Ask your workspace admin to <strong>send you an invitation</strong></li>
                      <li>• Check your email (including spam folder) for an invite link</li>
                      <li>• Or contact your admin directly if you don't know how to get started</li>
                    </ul>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <button
                  onClick={() => signIn("google", { callbackUrl: `${window.location.origin}/dashboard` })}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-border/70 bg-background px-4 py-3.5 text-sm font-medium shadow-sm transition-all duration-300 hover:bg-accent hover:border-border hover:shadow-md active:scale-[0.99]"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                  Continue with Google
                </button>

                <Link
                  href="/login/team"
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3.5 text-sm font-medium text-primary transition-all duration-300 hover:bg-primary/10 hover:shadow-md"
                >
                  <KeyRound className="h-4 w-4" />
                  Sign in with email & password
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-5 rounded-2xl border border-border/70 bg-muted/30 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                  Demo preview
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {[
                    { email: "boss@example.com", password: "demo-admin", label: "Admin" },
                    { email: "manager@example.com", password: "demo-manager", label: "Manager" },
                    { email: "employee1@example.com", password: "demo-employee", label: "Employee" },
                  ].map((demo) => (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => handleDemoLogin(demo.email, demo.password)}
                      className="rounded-xl border border-border/70 bg-background/80 px-3 py-2 text-left text-sm font-medium text-foreground transition hover:border-primary/40 hover:bg-primary/5"
                    >
                      <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{demo.label}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{demo.email}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 rounded-lg border border-blue-500/20 bg-blue-50/5 dark:bg-blue-950/10 p-3.5">
                <div className="flex gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-blue-900 dark:text-blue-200">Invite-only access</p>
                    <p className="text-blue-800/75 dark:text-blue-300/75 mt-1">
                      You'll need an active invitation to join a workspace. Ask your admin to send you one.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 rounded-2xl border border-border/70 bg-muted/30 p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">For organizations and teams</p>
                <p className="mt-1">
                  Invite-only access keeps each tenant secure and separate. Admins create the workspace,
                  managers coordinate operations, and team members stay focused on execution.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginCard />
    </Suspense>
  );
}
