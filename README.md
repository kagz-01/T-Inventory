# Touchline Inventory Platform

Materials sourcing, branding tracking & distribution management for Touchline Branding & Touchline Signage.

## Setup

### 1. Clone & Install

```bash
git clone <repo-url>
cd T-Inventory
npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env.local` and fill in:

```bash
cp .env.example .env.local
```

Required:
- **Supabase** — URL, anon key, service role key
- **Google OAuth** — Client ID + secret (for sign-in)
- **NEXTAUTH_SECRET** — Generate with `openssl rand -base64 32`
- **ADMIN_BOOTSTRAP_EMAIL** — Your email (first user becomes ADMIN)

### 3. Database

There are two routes, depending on your database state. **Pick one — do not run both.**

**Fresh database** — run `database/schema.sql` in the Supabase SQL Editor. That file is the canonical current shape of the database and needs no migrations.

**Existing database** — run `database/migrations/*.sql` in filename order instead. The migrations upgrade a database created by an older `schema.sql`:

```bash
npm run db:migrate
```

This needs `DIRECT_DATABASE_URL` (Supabase Dashboard → Connect → **Direct connection**, not the pooled URL). Or apply the files by hand via the SQL Editor.

`schema.sql` will **refuse to run** against an older database rather than silently half-applying — `CREATE TABLE IF NOT EXISTS` succeeds without adding columns to a table that already exists, so without that guard a re-run looks like it worked while leaving you half-migrated.

Migrations are idempotent and recorded in `schema_migrations`, so re-running is safe. **Do not edit `database/schema.sql` to make a change take effect** — add a migration instead. `schema.sql` creates tables; migrations alter them, and the two will otherwise drift apart again.

### 4. Run

```bash
npm run dev
```

Open `http://localhost:3000`.

## Checks

```bash
npm run typecheck   # tsc --noEmit
npm test            # runs every scripts/*.test.ts
```

`npm test` exits non-zero on failure, so it is safe to use in CI.

## Production

### Vercel Deployment

1. Push to GitHub
2. Import into Vercel
3. Set domain: `app.touchlineltd.co.ke`
4. Add environment variables (same as `.env.local` but with production values)
5. Set `NEXTAUTH_URL=https://app.touchlineltd.co.ke`

### Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create OAuth 2.0 credentials
3. Add authorized redirect URI: `https://app.touchlineltd.co.ke/api/auth/callback/google`
4. Copy Client ID + Secret to Vercel env vars

### DNS

Add to Cloudflare:
```
app.touchlineltd.co.ke  CNAME  cname.vercel-dns.com
```

## Tech Stack

- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- Supabase (PostgreSQL)
- NextAuth.js (Google OAuth + Email/Password)
- Recharts (dashboard charts)
- PWA (installable on mobile)

## Roles

| Role | Access |
|------|--------|
| ADMIN | Everything — team, tasks, materials, vendors, settings |
| MANAGER | Tasks, materials, vendors, team (cannot invite other managers) |
| EMPLOYEE | Own assigned tasks only — update status, upload photos, add comments |

Role rules are enforced **server-side**, not just by hiding nav links. API routes for the commercial book (orders, production, clients, reports, purchasing) return `403` for EMPLOYEE via `requireCommercialUser` in `src/lib/permissions.ts`. Attendance is self-service: you can always record your own, and only ADMIN/MANAGER can record anyone else's.

## Demo accounts

`boss@example.com` / `demo-admin` (plus manager and employee equivalents) bypass the `users` table and grant a real role. They are **opt-in only** and disabled unless `ENABLE_DEMO_AUTH=true` is set; in production they additionally require `FORCE_DEMO_AUTH=true`. Keep both unset on any deployed instance.

## Security model

All database access goes through the service-role key (`src/lib/supabase.ts`), which **bypasses Supabase Row Level Security**. Multi-tenancy is enforced entirely in application code by filtering on `organizationId`. Two consequences:

- Every query must remember its `organizationId` filter. New routes should follow the existing `requireOrgUser` / `requireCommercialUser` pattern.
- Enabling RLS is not sufficient as a backstop while the service-role key is in use. Real defence in depth requires moving to the anon key plus per-user JWTs so RLS actually applies — that is a separate piece of work.
