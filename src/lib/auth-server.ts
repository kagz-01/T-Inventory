import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { Pool } from "pg";
import { supabaseAdmin } from "@/lib/supabase";
import { Role } from "@/types/dbEnums";

const rawConnectionString =
  process.env.DATABASE_URL || process.env.DIRECT_DATABASE_URL || "";

// Strip sslmode query param so pg's `ssl: { rejectUnauthorized: false }` isn't overridden
const connectionString = rawConnectionString
  .replace(/([?&])sslmode=[^&]*&?/g, "$1")
  .replace(/[?&]$/, "");

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  baseURL:
    process.env.BETTER_AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    disableSignUp: false,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    },
  },
  plugins: [tanstackStartCookies()],
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const email = user.email?.toLowerCase();
          if (!email) return false;

          // Check if user already exists in public.users (our app user table)
          const { data: existing } = await supabaseAdmin
            .from("users")
            .select("id, active")
            .eq("email", email)
            .maybeSingle();

          if (existing) {
            if (!existing.active) return false;
            return { data: user };
          }

          // Check pending invite
          const { data: invite } = await supabaseAdmin
            .from("invites")
            .select("*")
            .eq("email", email)
            .eq("status", "PENDING")
            .gt("expiresat", new Date().toISOString())
            .order("createdat", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (invite) {
            await supabaseAdmin.from("users").insert({
              email,
              name: user.name || email.split("@")[0],
              image: user.image || null,
              role: invite.role,
              organizationid: invite.organizationid,
              active: true,
            });
            await supabaseAdmin
              .from("invites")
              .update({ status: "ACCEPTED", acceptedat: new Date().toISOString() })
              .eq("id", invite.id);
            return { data: user };
          }

          // Check admin bootstrap
          const bootstrapEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.toLowerCase();
          if (bootstrapEmail && email === bootstrapEmail) {
            const { count } = await supabaseAdmin
              .from("organizations")
              .select("id", { head: true, count: "exact" });
            if ((count ?? 0) === 0) {
              const { data: org } = await supabaseAdmin
                .from("organizations")
                .insert({ name: "Touchline", contactemail: email })
                .select("id")
                .maybeSingle();
              if (org) {
                await supabaseAdmin.from("users").insert({
                  email,
                  name: user.name || email.split("@")[0],
                  image: user.image || null,
                  role: Role.ADMIN,
                  organizationid: org.id,
                  active: true,
                });
                return { data: user };
              }
            }
          }

          // Invite-only: reject uninvited sign-ups
          return false;
        },
      },
    },
  },
});

export async function getSessionFromRequest(request?: Request) {
  const headers = request ? request.headers : getRequestHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session?.user?.email) return null;

  const { data: dbUser } = await supabaseAdmin
    .from("users")
    .select("id, email, name, role, organizationid, active")
    .eq("email", session.user.email.toLowerCase())
    .maybeSingle();

  if (!dbUser || !dbUser.active) return null;

  return {
    user: {
      id: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role as Role,
      organizationId: dbUser.organizationid as string | null,
    },
  };
}
