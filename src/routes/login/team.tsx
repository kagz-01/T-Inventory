"use client";

import { CompatImage as Image } from "@/lib/navigation-compat";
import { signInWithGoogle, signInWithEmail } from "@/lib/auth-client";
import { useCompatRouter as useRouter, useCompatSearchParams as useSearchParams } from "@/lib/navigation-compat";
import { Suspense, useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Lock, Mail, Users, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CompatLink as Link } from "@/lib/navigation-compat";

function TeamLoginCard() {
  const params = useSearchParams();
  const router = useRouter();
  const denied = params.get("error") === "AccessDenied";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleCredentialsLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await signInWithEmail(email, password);
    setLoading(false);

    if (!result?.error) {
      router.push("/dashboard");
      return;
    }

    setError("Invalid email or password");
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.12),transparent_30%),radial-gradient(circle_at_bottom_right,_rgba(245,158,11,0.12),transparent_30%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-5xl items-center justify-center px-4 py-12">
        <div className="grid w-full overflow-hidden rounded-[28px] border border-border/80 bg-card/80 shadow-[0_30px_90px_rgba(0,0,0,0.16)] backdrop-blur-xl lg:grid-cols-[0.9fr_1.1fr]">
          <div className="border-b border-border/80 bg-[linear-gradient(135deg,rgba(59,130,246,0.08),rgba(15,23,42,0.02),rgba(245,158,11,0.08))] p-8 lg:border-b-0 lg:border-r">
            <div className="flex items-center gap-3">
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
              <span className="text-lg font-semibold tracking-tight">Team access</span>
            </div>

            <h1 className="mt-8 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Sign in to your workspace
            </h1>
            <p className="mt-4 max-w-sm text-base leading-relaxed text-muted-foreground">
              Managers and team members use a clean, focused sign-in flow designed for day-to-day operations.
            </p>

            <div className="mt-8 space-y-4">
              {[
                "Purpose-built for employees, managers, and field teams",
                "Secure, invite-only access for each tenant",
                "Keep daily work separate from admin controls",
              ].map((item) => (
                <div key={item} className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/60 p-3">
                  <div className="mt-0.5 rounded-full bg-emerald-500/10 p-1 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-sm text-muted-foreground">{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 sm:p-8 lg:p-10">
            <div className="mx-auto max-w-md">
              <Link href="/login" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                <ArrowLeft className="h-4 w-4" />
                Back to access options
              </Link>

              <div className="mb-6">
                <h2 className="text-2xl font-bold tracking-tight text-foreground">Team sign in</h2>
                <p className="mt-1 text-sm text-muted-foreground">Use your email and password to continue.</p>
              </div>

              {denied && (
                <div className="mb-5 space-y-3">
                  <div className="flex gap-3 rounded-xl border border-amber-500/20 bg-amber-50/5 dark:bg-amber-950/10 p-3.5">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-500 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-semibold text-amber-900 dark:text-amber-200">You don't have access yet</p>
                      <p className="text-sm text-amber-800/75 dark:text-amber-300/75 mt-1">
                        Your email doesn't have an active invitation to any workspace.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-border/50 bg-muted/40 p-3 text-sm">
                    <p className="font-medium mb-2">What to do:</p>
                    <ul className="space-y-1.5 text-muted-foreground text-sm">
                      <li>• Ask your workspace admin to <strong>send you an invitation</strong></li>
                      <li>• Check your email for an invite link from your organization</li>
                      <li>• Once invited, you can sign in here with your credentials</li>
                    </ul>
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-5 flex gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm">
                  <AlertCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
                  <p className="font-medium">{error}</p>
                </div>
              )}

              <form onSubmit={handleCredentialsLogin} className="space-y-4">
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9 h-11"
                    required
                  />
                </div>

                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 h-11"
                    required
                  />
                </div>

                <Button type="submit" className="w-full h-11" disabled={loading}>
                  {loading ? "Signing in..." : "Continue to dashboard"}
                </Button>
              </form>

              <p className="mt-6 text-center text-xs text-muted-foreground">
                Need access? Ask your workspace admin to invite you.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TeamLoginPage() {
  return (
    <Suspense fallback={null}>
      <TeamLoginCard />
    </Suspense>
  );
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/login/team")({
  component: TeamLoginPage,
});
