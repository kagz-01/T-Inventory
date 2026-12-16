"use client";

import { createAuthClient } from "better-auth/react";
import { useEffect, useState } from "react";

export const authClient = createAuthClient();

export interface AppSessionUser {
  id: string;
  email: string;
  name?: string | null;
  role: string;
  organizationId?: string | null;
}

export function useSession() {
  const { data: betterSession, isPending } = authClient.useSession();
  const [appUser, setAppUser] = useState<AppSessionUser | null>(null);
  const [loadingRole, setLoadingRole] = useState(true);

  useEffect(() => {
    let active = true;
    if (isPending) return;
    if (!betterSession?.user) {
      setAppUser(null);
      setLoadingRole(false);
      return;
    }

    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        setAppUser(data?.user ?? null);
        setLoadingRole(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadingRole(false);
      });

    return () => {
      active = false;
    };
  }, [betterSession?.user?.email, isPending]);

  const status =
    isPending || loadingRole
      ? "loading"
      : appUser
        ? "authenticated"
        : "unauthenticated";

  return {
    data: appUser ? { user: appUser } : null,
    status,
  };
}

export async function signInWithGoogle(callbackURL = "/") {
  return authClient.signIn.social({
    provider: "google",
    callbackURL,
  });
}

export async function signInWithEmail(email: string, password: string) {
  return authClient.signIn.email({
    email,
    password,
  });
}

export async function signOutApp(redirectTo: string | { callbackUrl?: string } = "/login") {
  await authClient.signOut();
  const url = typeof redirectTo === "string" ? redirectTo : redirectTo.callbackUrl || "/login";
  window.location.href = url;
}
