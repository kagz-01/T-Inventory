"use client";

import Image from "next/image";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { getDefaultRouteForRole } from "@/lib/role-routing";

function SplashScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-border bg-card shadow-sm animate-pulse">
          <Image
            src="/logo/logo.png"
            alt="Touchline Inventory"
            width={56}
            height={56}
            priority
            className="h-full w-full object-cover"
          />
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold tracking-tight text-foreground">
            Touchline Inventory
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Loading workspace...
          </p>
        </div>
      </div>
    </div>
  );
}

function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: session, status } = useSession();

  const callbackUrl = params.get("callbackUrl");
  const errorParam = params.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState<"none" | "email" | "google">("none");
  const [inviteNotice, setInviteNotice] = useState(errorParam === "AccessDenied");
  const [errorMessage, setErrorMessage] = useState<string | null>(
    errorParam && errorParam !== "AccessDenied"
      ? "Sign in failed. Please check your credentials and try again."
      : null
  );

  // If already signed in, route directly to role's home
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      const role = (session.user as any)?.role as string | undefined;
      router.replace(callbackUrl || getDefaultRouteForRole(role));
    }
  }, [status, session, callbackUrl, router]);

  // Load first (splash), then show login or redirect
  if (status === "loading" || status === "authenticated") {
    return <SplashScreen />;
  }

  async function handleEmailLogin(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) return;

    setLoading("email");
    setErrorMessage(null);
    setInviteNotice(false);

    try {
      const result = await signIn("credentials", {
        email: cleanEmail,
        password,
        redirect: false,
      });

      if (!result?.ok) {
        const err = result?.error || "";
        if (err === "INVITE_ONLY" || err === "AccessDenied") {
          setInviteNotice(true);
        } else if (err === "USE_GOOGLE") {
          setErrorMessage(
            "This account signs in with Google. Click \"Continue with Google\" below."
          );
        } else if (err === "ACCOUNT_DISABLED") {
          setErrorMessage(
            "Your account has been deactivated. Contact your organization admin."
          );
        } else {
          setErrorMessage("Incorrect email or password.");
        }
        setLoading("none");
        return;
      }

      // Resolve role-based landing route from active session
      const sessionRes = await fetch("/api/auth/session");
      const sessionData = await sessionRes.json().catch(() => null);
      const role = sessionData?.user?.role as string | undefined;

      router.replace(callbackUrl || getDefaultRouteForRole(role));
    } catch {
      setErrorMessage("Something went wrong. Please try again.");
      setLoading("none");
    }
  }

  async function handleGoogleLogin() {
    setLoading("google");
    setErrorMessage(null);
    setInviteNotice(false);
    await signIn("google", {
      callbackUrl: callbackUrl || "/",
    });
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-8 text-foreground">
      <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-card p-6 shadow-sm sm:max-w-md sm:p-8">
        {/* Centered Brand Header */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-border bg-background shadow-sm sm:h-14 sm:w-14">
            <Image
              src="/logo/logo.png"
              alt="Touchline Inventory"
              width={56}
              height={56}
              priority
              className="h-full w-full object-cover"
            />
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight">
            Sign in to Touchline Inventory
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Access inventory, sourcing, production, and tasks
          </p>
        </div>

        {/* Invite-Only Warning Card (TouchDesk style) */}
        {inviteNotice && (
          <section
            role="alert"
            aria-labelledby="invite-only-title"
            className="mt-5 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-4 text-left"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-500">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <span className="inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Private by design
                </span>
                <h2
                  id="invite-only-title"
                  className="mt-2 text-sm font-bold text-foreground"
                >
                  Touchline Inventory is invite-only
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  No account was found for that email. This workspace is only
                  for team members invited by their organization.
                </p>
              </div>
            </div>
            <div className="mt-3 rounded-xl border border-amber-500/20 bg-background/80 p-3">
              <p className="text-xs font-semibold text-foreground">
                How to get access
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Ask your Admin / Boss to invite your work email under{" "}
                <span className="font-medium text-foreground">Team</span>, then
                sign in with that same email or Google account.
              </p>
            </div>
          </section>
        )}

        {/* Standard Error Banner */}
        {errorMessage && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Google Sign-In */}
        <div className="mt-6">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading !== "none"}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium shadow-sm transition hover:bg-muted/60 disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            {loading === "google"
              ? "Connecting to Google..."
              : "Continue with Google"}
          </button>
        </div>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
            or with email
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              Work email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@touchlineltd.co.ke"
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-9 pr-10 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading !== "none"}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 disabled:opacity-50"
          >
            {loading === "email" ? "Signing in..." : "Sign in"}
            {loading !== "email" && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-muted-foreground">
          Invite-only workspace · You&apos;ll be routed straight to your role&apos;s
          tools.
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<SplashScreen />}>
      <LoginForm />
    </Suspense>
  );
}
