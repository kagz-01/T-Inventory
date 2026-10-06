-- =============================================================================
-- Touchline Inventory — Database Schema (canonical, current state)
--
-- This file defines the COMPLETE current shape of the database. It already
-- includes everything in database/migrations/*.sql — do not run both for a
-- fresh install.
--
--   Fresh database  ->  run this file. That is all you need.
--   Existing database -> run database/migrations/*.sql INSTEAD. This file will
--                         refuse to run against an older schema (see the guard
--                         below), because CREATE TABLE IF NOT EXISTS silently
--                         succeeds without adding columns to a table that
--                         already exists — the statement would appear to
--                         succeed while leaving the database half-upgraded.
--
-- Safe to run on shared Supabase (IF NOT EXISTS throughout, no DROP).
-- Run in the Supabase SQL Editor. Safe to re-run on a current database.
-- =============================================================================

-- Refuse to run against a database created before migrations existed. Without
-- this, running this file on an older database looks like it worked.
DO $$
DECLARE
  has_old_materials boolean;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'materials'
  ) THEN
    SELECT NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'materials'
        -- Unquoted identifiers are folded to lower case by Postgres, so this
        -- comparison must be case-insensitive or the guard fires against a
        -- perfectly current database.
        AND lower(column_name) = 'costperunit'
    ) INTO has_old_materials;

    IF has_old_materials THEN
      RAISE EXCEPTION
        'This schema.sql is for FRESH databases only. Your database has the older materials table (no costPerUnit column) — run the files in database/migrations/ in order instead.';
    END IF;
  END IF;
END $$;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─────────────────────────────────────────────────────────────────────────────
-- ENUMS
-- ─────────────────────────────────────────────────────────────────────────────

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invite_status') THEN
        CREATE TYPE invite_status AS ENUM ('PENDING','ACCEPTED','EXPIRED','REVOKED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'org_audit_event_type') THEN
        CREATE TYPE org_audit_event_type AS ENUM (
            'INVITE_SENT','INVITE_RESENT','INVITE_REVOKED','INVITE_ACCEPTED',
            'ROLE_CHANGED','MEMBER_DEACTIVATED','MEMBER_REACTIVATED','ORG_UPDATED'
        );
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'role') THEN
        CREATE TYPE role AS ENUM ('ADMIN','MANAGER','EMPLOYEE');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_status') THEN
        CREATE TYPE task_status AS ENUM (
            'PENDING','ASSIGNED','SEARCHING','REASSIGNED','FOUND','SAMPLE_COLLECTED',
            'AWAITING_APPROVAL','PURCHASED','BRANDING_IN_PROGRESS','BRANDING_COMPLETE','DISTRIBUTED','UNAVAILABLE'
        );
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'vendor_type') THEN
        CREATE TYPE vendor_type AS ENUM ('SOURCING','BRANDING','BOTH');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_priority') THEN
        CREATE TYPE task_priority AS ENUM ('LOW','NORMAL','HIGH','URGENT');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'photo_kind') THEN
        CREATE TYPE photo_kind AS ENUM ('SAMPLE','ARTWORK','BRANDED_PROOF','DELIVERY_PROOF');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_event_type') THEN
        CREATE TYPE task_event_type AS ENUM (
            'CREATED','ASSIGNED','REASSIGNED','STATUS_CHANGED','PHOTO_ADDED','VENDOR_LINKED',
            'BRANDING_VENDOR_LINKED','ARTWORK_UPLOADED','DISTRIBUTION_RECORDED','COMMENT_ADDED'
        );
    END IF;
END$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- ORGANIZATIONS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  logoUrl TEXT,
  contactEmail TEXT,
  contactPhone TEXT,
  currency TEXT NOT NULL DEFAULT 'KES',
  -- A Kenyan tax invoice must carry the supplier's KRA PIN to be valid.
  taxPin TEXT,
  legalName TEXT,
  addressLine TEXT,
  vatRegistered boolean NOT NULL DEFAULT false,
  plan TEXT NOT NULL DEFAULT 'FREE',
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- USERS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  emailVerified timestamptz,
  image TEXT,
  phone TEXT,
  passwordHash TEXT,
  role role NOT NULL DEFAULT 'EMPLOYEE',
  active boolean NOT NULL DEFAULT true,
  createdAt timestamptz NOT NULL DEFAULT now(),
  organizationId TEXT,
  CONSTRAINT fk_users_organization FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_users_organization ON users(organizationId);

-- ─────────────────────────────────────────────────────────────────────────────
-- NEXTAUTH TABLES
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  type TEXT NOT NULL,
  provider TEXT NOT NULL,
  providerAccountId TEXT NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at integer,
  token_type TEXT,
  scope TEXT,
  id_token TEXT,
  session_state TEXT,
  CONSTRAINT accounts_user_fk FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_accounts_provider_account ON accounts(provider, providerAccountId);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  sessionToken TEXT UNIQUE NOT NULL,
  userId TEXT NOT NULL,
  expires timestamptz NOT NULL,
  CONSTRAINT sessions_user_fk FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS verification_tokens (
  identifier TEXT NOT NULL,
  token TEXT UNIQUE NOT NULL,
  expires timestamptz NOT NULL,
  PRIMARY KEY(identifier, token)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- INVITES
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS invites (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  role role NOT NULL DEFAULT 'EMPLOYEE',
  token TEXT UNIQUE NOT NULL,
  status invite_status NOT NULL DEFAULT 'PENDING',
  expiresAt timestamptz NOT NULL,
  acceptedAt timestamptz,
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  organizationId TEXT NOT NULL,
  invitedById TEXT NOT NULL,
  CONSTRAINT invites_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT invites_inviter_fk FOREIGN KEY (invitedById) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_invites_organization ON invites(organizationId);
CREATE INDEX IF NOT EXISTS idx_invites_email ON invites(email);

-- ─────────────────────────────────────────────────────────────────────────────
-- ORG AUDIT LOGS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS org_audit_logs (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL,
  actorId TEXT,
  type org_audit_event_type NOT NULL,
  targetEmail TEXT,
  fromValue TEXT,
  toValue TEXT,
  note TEXT,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT org_audit_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_org_audit_org ON org_audit_logs(organizationId);

-- ─────────────────────────────────────────────────────────────────────────────
-- MATERIALS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  description TEXT,
  stockOnHand double precision NOT NULL DEFAULT 0,
  reorderThreshold double precision NOT NULL DEFAULT 0,

  -- Costing. costPerUnit is entered manually because prices are dynamic and
  -- come from different suppliers; material_costs keeps the dated history.
  costPerUnit double precision,
  currency text NOT NULL DEFAULT 'KES',

  -- Replenishment. reorderThreshold alone is a guess; with a measured burn
  -- rate and a known lead time the reorder point becomes arithmetic.
  leadTimeDays double precision NOT NULL DEFAULT 0,
  safetyStock double precision NOT NULL DEFAULT 0,
  averageDailyUsage double precision NOT NULL DEFAULT 0,
  minOrderQuantity double precision NOT NULL DEFAULT 0,
  preferredVendorId text,

  -- Sheet / roll goods. Signage material is cut from blanks, so the blank size
  -- is what makes an offcut measurable and costable.
  trackRemnants boolean NOT NULL DEFAULT false,
  sheetWidthMm double precision,
  sheetLengthMm double precision,
  thicknessMm double precision,

  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  organizationId TEXT NOT NULL,
  CONSTRAINT materials_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_materials_category ON materials(category);
CREATE INDEX IF NOT EXISTS idx_materials_org ON materials(organizationId);


-- ─────────────────────────────────────────────────────────────────────────────
-- MATERIAL PHOTOS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS material_photos (
  id TEXT PRIMARY KEY,
  materialId TEXT NOT NULL,
  url TEXT NOT NULL,
  caption TEXT,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT material_photos_material_fk FOREIGN KEY (materialId) REFERENCES materials(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────────────────────────────────
-- VENDORS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type vendor_type NOT NULL DEFAULT 'SOURCING',
  address TEXT,
  contactName TEXT,
  phone TEXT,
  email TEXT,
  notes TEXT,
  rating integer,
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  organizationId TEXT NOT NULL,
  CONSTRAINT vendors_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_vendors_org ON vendors(organizationId);

-- Cost history, so valuation never depends on the current vendor quote.
CREATE TABLE IF NOT EXISTS material_costs (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  vendorId TEXT REFERENCES vendors(id) ON DELETE SET NULL,
  unitCost double precision NOT NULL,
  currency text NOT NULL DEFAULT 'KES',
  effectiveFrom timestamptz NOT NULL DEFAULT now(),
  recordedBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  note TEXT,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_material_costs_material ON material_costs(organizationId, materialId, effectiveFrom DESC);

-- ── Expanded materials columns (Phase 1) ───────────────────────────────────

DO $$ BEGIN
    ALTER TABLE materials ADD COLUMN IF NOT EXISTS costPerUnit double precision;
    ALTER TABLE materials ADD COLUMN IF NOT EXISTS supplierId text REFERENCES vendors(id);
EXCEPTION WHEN duplicate_column THEN null;
END$$;


-- ─────────────────────────────────────────────────────────────────────────────
-- VENDOR-MATERIAL PRICING
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS vendor_materials (
  id TEXT PRIMARY KEY,
  vendorId TEXT NOT NULL,
  materialId TEXT NOT NULL,
  price double precision NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  quantityAvail double precision,
  lastCheckedAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vm_vendor_fk FOREIGN KEY (vendorId) REFERENCES vendors(id) ON DELETE CASCADE,
  CONSTRAINT vm_material_fk FOREIGN KEY (materialId) REFERENCES materials(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_vendor_material ON vendor_materials(vendorId, materialId);

-- ─────────────────────────────────────────────────────────────────────────────
-- PROJECTS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  clientName TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  createdAt timestamptz NOT NULL DEFAULT now(),
  organizationId TEXT NOT NULL,
  CONSTRAINT projects_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_projects_org ON projects(organizationId);

-- ─────────────────────────────────────────────────────────────────────────────
-- CLIENT REFERENCE LIBRARY
-- Production foundation for repeat customers, sample work, and project history.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS client_companies (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL,
  name TEXT NOT NULL,
  contactName TEXT,
  phone TEXT,
  email TEXT,
  location TEXT,
  industry TEXT,
  website TEXT,
  notes TEXT,
  isRepeatCustomer boolean NOT NULL DEFAULT false,
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_companies_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_client_companies_org ON client_companies(organizationId);
CREATE INDEX IF NOT EXISTS idx_client_companies_name ON client_companies(name);

CREATE TABLE IF NOT EXISTS client_contacts (
  id TEXT PRIMARY KEY,
  companyId TEXT NOT NULL,
  organizationId TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT,
  phone TEXT,
  email TEXT,
  notes TEXT,
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_contacts_company_fk FOREIGN KEY (companyId) REFERENCES client_companies(id) ON DELETE CASCADE,
  CONSTRAINT client_contacts_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_client_contacts_company ON client_contacts(companyId);

CREATE TABLE IF NOT EXISTS client_projects (
  id TEXT PRIMARY KEY,
  companyId TEXT NOT NULL,
  organizationId TEXT NOT NULL,
  title TEXT NOT NULL,
  projectType TEXT NOT NULL DEFAULT 'WORK',
  location TEXT,
  description TEXT,
  summary TEXT,
  status TEXT NOT NULL DEFAULT 'COMPLETED',
  workCompletedAt timestamptz,
  referenceEnabled boolean NOT NULL DEFAULT true,
  valueNumeric double precision,
  currency TEXT NOT NULL DEFAULT 'KES',
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_projects_company_fk FOREIGN KEY (companyId) REFERENCES client_companies(id) ON DELETE CASCADE,
  CONSTRAINT client_projects_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_client_projects_company ON client_projects(companyId);
CREATE INDEX IF NOT EXISTS idx_client_projects_org ON client_projects(organizationId);
CREATE INDEX IF NOT EXISTS idx_client_projects_date ON client_projects(workCompletedAt DESC);

CREATE TABLE IF NOT EXISTS client_project_photos (
  id TEXT PRIMARY KEY,
  projectId TEXT NOT NULL,
  organizationId TEXT NOT NULL,
  url TEXT NOT NULL,
  caption TEXT,
  kind TEXT NOT NULL DEFAULT 'SAMPLE',
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_project_photos_project_fk FOREIGN KEY (projectId) REFERENCES client_projects(id) ON DELETE CASCADE,
  CONSTRAINT client_project_photos_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_client_project_photos_project ON client_project_photos(projectId);

CREATE TABLE IF NOT EXISTS client_notes (
  id TEXT PRIMARY KEY,
  companyId TEXT NOT NULL,
  organizationId TEXT NOT NULL,
  authorId TEXT,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'GENERAL',
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_notes_company_fk FOREIGN KEY (companyId) REFERENCES client_companies(id) ON DELETE CASCADE,
  CONSTRAINT client_notes_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT client_notes_author_fk FOREIGN KEY (authorId) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_client_notes_company ON client_notes(companyId, createdAt DESC);

CREATE TABLE IF NOT EXISTS client_follow_ups (
  id TEXT PRIMARY KEY,
  companyId TEXT NOT NULL,
  organizationId TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN',
  dueAt timestamptz,
  createdById TEXT,
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_follow_ups_company_fk FOREIGN KEY (companyId) REFERENCES client_companies(id) ON DELETE CASCADE,
  CONSTRAINT client_follow_ups_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT client_follow_ups_creator_fk FOREIGN KEY (createdById) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_client_follow_ups_company ON client_follow_ups(companyId, dueAt);
CREATE INDEX IF NOT EXISTS idx_client_follow_ups_status ON client_follow_ups(status, dueAt);

-- ─────────────────────────────────────────────────────────────────────────────
-- SOURCING TASKS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sourcing_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  materialId TEXT NOT NULL,
  quantityNeeded double precision NOT NULL,
  status task_status NOT NULL DEFAULT 'PENDING',
  priority task_priority NOT NULL DEFAULT 'NORMAL',
  projectId TEXT,
  vendorId TEXT,
  quotedPrice double precision,
  brandingVendorId TEXT,
  brandingMethod TEXT,
  brandingCost double precision,
  artworkUrl TEXT,
  assignedToId TEXT,
  createdById TEXT NOT NULL,
  lastActivityAt timestamptz NOT NULL DEFAULT now(),
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now(),
  organizationId TEXT NOT NULL,
  CONSTRAINT st_material_fk FOREIGN KEY (materialId) REFERENCES materials(id),
  CONSTRAINT st_project_fk FOREIGN KEY (projectId) REFERENCES projects(id),
  CONSTRAINT st_vendor_fk FOREIGN KEY (vendorId) REFERENCES vendors(id),
  CONSTRAINT st_branding_vendor_fk FOREIGN KEY (brandingVendorId) REFERENCES vendors(id),
  CONSTRAINT st_assigned_fk FOREIGN KEY (assignedToId) REFERENCES users(id),
  CONSTRAINT st_createdby_fk FOREIGN KEY (createdById) REFERENCES users(id),
  CONSTRAINT st_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_sourcing_tasks_status ON sourcing_tasks(status);
CREATE INDEX IF NOT EXISTS idx_sourcing_tasks_assigned ON sourcing_tasks(assignedToId);
CREATE INDEX IF NOT EXISTS idx_sourcing_tasks_org ON sourcing_tasks(organizationId);

-- ─────────────────────────────────────────────────────────────────────────────
-- TASK PHOTOS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS task_photos (
  id TEXT PRIMARY KEY,
  taskId TEXT NOT NULL,
  url TEXT NOT NULL,
  kind photo_kind NOT NULL DEFAULT 'SAMPLE',
  caption TEXT,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_photos_task_fk FOREIGN KEY (taskId) REFERENCES sourcing_tasks(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────────────────────────────────────
-- TASK EVENTS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS task_events (
  id TEXT PRIMARY KEY,
  taskId TEXT NOT NULL,
  actorId TEXT NOT NULL,
  type task_event_type NOT NULL,
  fromValue TEXT,
  toValue TEXT,
  note TEXT,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_events_task_fk FOREIGN KEY (taskId) REFERENCES sourcing_tasks(id) ON DELETE CASCADE,
  CONSTRAINT task_events_actor_fk FOREIGN KEY (actorId) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_task_events_task ON task_events(taskId);

-- ─────────────────────────────────────────────────────────────────────────────
-- TASK COMMENTS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS task_comments (
  id TEXT PRIMARY KEY,
  taskId TEXT NOT NULL,
  authorId TEXT NOT NULL,
  body TEXT NOT NULL,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_comments_task_fk FOREIGN KEY (taskId) REFERENCES sourcing_tasks(id) ON DELETE CASCADE,
  CONSTRAINT task_comments_author_fk FOREIGN KEY (authorId) REFERENCES users(id)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- DISTRIBUTION RECORDS
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS distribution_records (
  id TEXT PRIMARY KEY,
  taskId TEXT NOT NULL,
  organizationId TEXT NOT NULL,
  recipientName TEXT NOT NULL,
  recipientContact TEXT,
  quantity double precision NOT NULL,
  deliveryDate timestamptz NOT NULL DEFAULT now(),
  deliveredById TEXT NOT NULL,
  proofPhotoUrl TEXT,
  notes TEXT,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dist_task_fk FOREIGN KEY (taskId) REFERENCES sourcing_tasks(id) ON DELETE CASCADE,
  CONSTRAINT dist_delivered_by_fk FOREIGN KEY (deliveredById) REFERENCES users(id),
  CONSTRAINT dist_org_fk FOREIGN KEY (organizationId) REFERENCES organizations(id)
);
CREATE INDEX IF NOT EXISTS idx_distribution_task ON distribution_records(taskId);
CREATE INDEX IF NOT EXISTS idx_distribution_org ON distribution_records(organizationId);

-- ─────────────────────────────────────────────────────────────────────────────
-- SEED DEFAULT ORGANIZATION
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO organizations (id, name, contactEmail, contactPhone, currency)
VALUES ('org_touchline', 'Touchline', 'info@touchlineltd.co.ke', '+254722668696', 'KES')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- PHASE 1 — Stock Movements
-- =============================================================================

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'stock_movement_type') THEN
        CREATE TYPE stock_movement_type AS ENUM ('RECEIVED','ISSUED','ADJUSTED','RETURNED','SCRAPPED');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id),
  type stock_movement_type NOT NULL,
  quantity double precision NOT NULL,
  -- Frozen at the moment of the movement, so a later price change cannot
  -- restate the cost of stock already issued.
  unitCost double precision,
  locationId text,
  destinationLocationId text,
  referenceType TEXT,
  referenceId TEXT,
  notes TEXT,
  actorId TEXT NOT NULL REFERENCES users(id),
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stock_movements_org ON stock_movements(organizationId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_material ON stock_movements(materialId);


-- ─────────────────────────────────────────────────────────────────────────────
-- LEADS
-- Site enquiries that have not yet become an order. The app had /api/leads and
-- a /leads screen, but no table for it — the feature could never have worked.
-- camelCase throughout, matching the rest of the schema.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL,
  fullName TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  -- Which arm of the business the enquiry came in through.
  brand TEXT,
  service TEXT,
  location TEXT,
  message TEXT,
  preferredDate date,
  -- new | contacted | converted | closed
  status TEXT NOT NULL DEFAULT 'new',
  -- Set when the lead is converted into a sourcing task; the lead is kept so
  -- the original enquiry details stay attached to the work it became.
  convertedTaskId TEXT REFERENCES sourcing_tasks(id) ON DELETE SET NULL,
  convertedAt timestamptz,
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_leads_org_created ON leads(organizationId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(organizationId, status);

-- =============================================================================
-- PHASE 2 — Customer Orders + Production Jobs
-- =============================================================================

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
        CREATE TYPE order_status AS ENUM (
            'ENQUIRY','QUOTE_SENT','QUOTE_ACCEPTED','IN_PRODUCTION',
            'QUALITY_CHECK','READY','DELIVERED','INSTALLED','COMPLETED','CANCELLED'
        );
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_type') THEN
        CREATE TYPE order_type AS ENUM ('SIGNAGE','BRANDING','MIXED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'job_status') THEN
        CREATE TYPE job_status AS ENUM ('QUEUED','IN_PROGRESS','ON_HOLD','COMPLETED','CANCELLED');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS customer_orders (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  orderNumber SERIAL,
  customerName TEXT NOT NULL,
  -- The single customer record this order belongs to. customerName stays as the
  -- typed fallback so older rows keep working, but a customer's full history is
  -- only reachable through this link.
  customerId text REFERENCES client_companies(id) ON DELETE SET NULL,
  customerContact TEXT,
  locationAddress TEXT,
  description TEXT NOT NULL,
  orderType order_type NOT NULL DEFAULT 'SIGNAGE',
  status order_status NOT NULL DEFAULT 'ENQUIRY',
  quotedAmount double precision,
  paidAmount double precision DEFAULT 0,
  dueDate date,
  deliveryAddress TEXT,
  notes TEXT,
  createdById TEXT NOT NULL REFERENCES users(id),
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customer_orders_org ON customer_orders(organizationId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_customer_orders_status ON customer_orders(status);

-- ── Link tasks to orders ────────────────────────────────────────────────────

DO $$ BEGIN
    ALTER TABLE sourcing_tasks ADD COLUMN IF NOT EXISTS customerOrderId TEXT REFERENCES customer_orders(id);
EXCEPTION WHEN duplicate_column THEN null;
END$$;

CREATE INDEX IF NOT EXISTS idx_sourcing_tasks_order ON sourcing_tasks(customerOrderId);
CREATE INDEX IF NOT EXISTS idx_customer_orders_customer ON customer_orders(organizationId, customerId);
CREATE INDEX IF NOT EXISTS idx_customer_orders_name ON customer_orders(organizationId, lower(customerName));

CREATE TABLE IF NOT EXISTS customer_order_items (
  id TEXT PRIMARY KEY,
  customerOrderId TEXT NOT NULL REFERENCES customer_orders(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity double precision NOT NULL DEFAULT 1,
  unitPrice double precision,
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_coi_order ON customer_order_items(customerOrderId);

CREATE TABLE IF NOT EXISTS production_jobs (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  customerOrderId TEXT REFERENCES customer_orders(id),
  title TEXT NOT NULL,
  status job_status NOT NULL DEFAULT 'QUEUED',
  assignedToId TEXT REFERENCES users(id),
  estimatedHours double precision,
  actualHours double precision,
  startDate date,
  dueDate date,
  completedAt timestamptz,
  notes TEXT,

  -- Cost freeze. Populated when the job is closed; reports read these rather
  -- than re-deriving from live rows, so a closed job stays closed.
  quotedAmount double precision,
  costedAt timestamptz,
  costedBy TEXT,
  totalMaterialCost double precision,
  totalLabourCost double precision,
  totalSubcontractCost double precision,
  totalChargesCost double precision,
  totalJobCost double precision,
  grossMarginAmount double precision,
  grossMarginPct double precision,
  -- Share of material that ended up on the job rather than in the remnant bin.
  materialYieldPct double precision,

  createdById TEXT NOT NULL REFERENCES users(id),
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_production_jobs_org ON production_jobs(organizationId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_production_jobs_status ON production_jobs(status);
CREATE INDEX IF NOT EXISTS idx_production_jobs_assigned ON production_jobs(assignedToId);

CREATE TABLE IF NOT EXISTS production_materials (
  id TEXT PRIMARY KEY,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id),
  quantityUsed double precision NOT NULL,
  -- Cost snapshotted at issue time. Without it a job's margin would be
  -- recalculated from today's supplier quote forever.
  unitCost double precision,
  description TEXT,
  -- Evidence: photo of the physical sheet or blank that went into the job.
  photoUrl TEXT,
  -- The offcut this consumption produced, if any was returned to stock.
  remnantId TEXT,
  issuedBy TEXT REFERENCES users(id),
  issuedAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_prod_materials_job ON production_materials(productionJobId);

CREATE TABLE IF NOT EXISTS production_steps (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING','IN_PROGRESS','COMPLETED')),
  assignedToId TEXT REFERENCES users(id),
  completedAt TIMESTAMPTZ,
  sort_order INT DEFAULT 0,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  createdAt TIMESTAMPTZ DEFAULT now(),
  updatedAt TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_prod_steps_job ON production_steps(productionJobId);

-- =============================================================================
-- PHASE 3 — Purchase Orders + Quotations
-- =============================================================================

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'po_status') THEN
        CREATE TYPE po_status AS ENUM ('DRAFT','SUBMITTED','PARTIAL','RECEIVED','CANCELLED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'quotation_status') THEN
        CREATE TYPE quotation_status AS ENUM ('PENDING','ACCEPTED','REJECTED','EXPIRED');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS purchase_orders (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  supplierId TEXT NOT NULL REFERENCES vendors(id),
  status po_status NOT NULL DEFAULT 'DRAFT',
  totalEstimate double precision,
  expectedDate date,
  notes TEXT,
  createdById TEXT NOT NULL REFERENCES users(id),
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_po_org ON purchase_orders(organizationId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_po_supplier ON purchase_orders(supplierId);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id TEXT PRIMARY KEY,
  purchaseOrderId TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id),
  quantityOrdered double precision NOT NULL,
  quantityReceived double precision DEFAULT 0,
  unitCost double precision,
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_poi_order ON purchase_order_items(purchaseOrderId);

CREATE TABLE IF NOT EXISTS quotations (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  supplierId TEXT NOT NULL REFERENCES vendors(id),
  materialDescription TEXT NOT NULL,
  quotedPrice double precision NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  quantity double precision,
  validUntil date,
  notes TEXT,
  status quotation_status NOT NULL DEFAULT 'PENDING',
  createdById TEXT NOT NULL REFERENCES users(id),
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_quotations_org ON quotations(organizationId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_quotations_supplier ON quotations(supplierId);

-- =============================================================================
-- PHASE 4 — Attendance + Activity Events
-- =============================================================================

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  userId TEXT NOT NULL REFERENCES users(id),
  date date NOT NULL,
  clockIn timestamptz,
  clockOut timestamptz,
  status TEXT NOT NULL DEFAULT 'ABSENT' CHECK (status IN ('PRESENT','ABSENT','HALF_DAY','LEAVE')),
  notes TEXT,
  createdAt timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organizationId, userId, date)
);
CREATE INDEX IF NOT EXISTS idx_attendance_org_date ON attendance(organizationId, date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_user ON attendance(userId, date DESC);

CREATE TABLE IF NOT EXISTS activity_events (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actorId TEXT NOT NULL REFERENCES users(id),
  eventType TEXT NOT NULL,
  entityType TEXT NOT NULL,
  entityId TEXT NOT NULL,
  metadata JSONB,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_activity_org_date ON activity_events(organizationId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_activity_entity ON activity_events(entityType, entityId);

-- ─────────────────────────────────────────────────────────────────────────────
-- STOCK LOCATIONS
-- A signage team holds stock in more than one place — fab shop, install van,
-- WIP rack. A single org-wide number cannot represent stock nobody at the shop
-- can reach. materials.stockOnHand stays the org-wide total for the existing
-- reports; material_location_stock is the breakdown.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$ BEGIN
  CREATE TYPE stock_location_kind AS ENUM ('SHOP','VAN','OFFSITE','WIP','SUPPLIER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS stock_locations (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind stock_location_kind NOT NULL DEFAULT 'SHOP',
  notes TEXT,
  active boolean NOT NULL DEFAULT true,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stock_locations_org ON stock_locations(organizationId, active);

CREATE TABLE IF NOT EXISTS material_location_stock (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  locationId TEXT NOT NULL REFERENCES stock_locations(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  quantity double precision NOT NULL DEFAULT 0,
  updatedAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT material_location_stock_unique UNIQUE (locationId, materialId)
);
CREATE INDEX IF NOT EXISTS idx_mls_material ON material_location_stock(organizationId, materialId);

-- ─────────────────────────────────────────────────────────────────────────────
-- REMNANTS (offcuts)
-- Material is bought as sheets and consumed as parts. Issuing a job used to
-- decrement a whole sheet, overstating every job's cost, with nowhere to record
-- the usable remainder. An offcut is our own stock, not waste — it is returned
-- with its real dimensions and a pro-rated share of the sheet's cost.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$ BEGIN
  CREATE TYPE remnant_status AS ENUM ('AVAILABLE','RESERVED','CONSUMED','SCRAPPED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS material_remnants (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  locationId TEXT REFERENCES stock_locations(id) ON DELETE SET NULL,
  sourceJobId TEXT REFERENCES production_jobs(id) ON DELETE SET NULL,
  sourceMovementId TEXT,
  widthMm double precision NOT NULL,
  lengthMm double precision NOT NULL,
  areaMm2 double precision NOT NULL DEFAULT 0,
  status remnant_status NOT NULL DEFAULT 'AVAILABLE',
  -- Pro-rated from the parent sheet by area, so a remnant is worth something
  -- on the balance sheet instead of being written off.
  allocatedCost double precision NOT NULL DEFAULT 0,
  parentAreaMm2 double precision,
  notes TEXT,
  createdBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  createdAt timestamptz NOT NULL DEFAULT now(),
  consumedAt timestamptz,
  scrapReason TEXT
);
CREATE INDEX IF NOT EXISTS idx_remnants_available ON material_remnants(organizationId, materialId, status);
CREATE INDEX IF NOT EXISTS idx_remnants_location ON material_remnants(locationId, status);

-- ─────────────────────────────────────────────────────────────────────────────
-- JOB COSTING
-- Material is not the cost of a signage job — cutting, welding, printing and
-- installing is. Every money column below is a snapshot, never a live reference,
-- so a closed job cannot restate itself when a price is edited.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS labour_rates (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  -- Null userId means this is the default for the role.
  userId TEXT REFERENCES users(id) ON DELETE CASCADE,
  role text,
  hourlyRate double precision NOT NULL,
  currency text NOT NULL DEFAULT 'KES',
  effectiveFrom timestamptz NOT NULL DEFAULT now(),
  effectiveTo timestamptz,
  note TEXT,
  createdBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_labour_rates_lookup ON labour_rates(organizationId, userId, effectiveFrom DESC);

CREATE TABLE IF NOT EXISTS job_sessions (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  sessionDate date NOT NULL,
  locationAddress TEXT,
  notes TEXT,
  -- REMOTE = at the customer's site, WORKSHOP = in the fab shop.
  setting text NOT NULL DEFAULT 'WORKSHOP',
  completedAt timestamptz,
  createdBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_job_sessions_job ON job_sessions(productionJobId, sessionDate);
CREATE INDEX IF NOT EXISTS idx_job_sessions_org_date ON job_sessions(organizationId, sessionDate DESC);

CREATE TABLE IF NOT EXISTS job_labour (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  userId TEXT REFERENCES users(id) ON DELETE SET NULL,
  jobSessionId TEXT REFERENCES job_sessions(id) ON DELETE SET NULL,
  -- The day the work happened, which is what the record is audited against.
  workedOn date NOT NULL,
  hours double precision NOT NULL,
  -- Snapshotted so a later pay rise cannot rewrite history.
  hourlyRate double precision NOT NULL,
  description TEXT,
  createdBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_job_labour_job ON job_labour(productionJobId, workedOn);
CREATE INDEX IF NOT EXISTS idx_job_labour_user ON job_labour(organizationId, userId, workedOn);

CREATE TABLE IF NOT EXISTS job_subcontract (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  vendorId TEXT REFERENCES vendors(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  amount double precision NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'KES',
  status text NOT NULL DEFAULT 'QUOTED',
  invoiceRef TEXT,
  completedOn date,
  createdBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_job_subcontract_job ON job_subcontract(productionJobId);

-- Free-text charges that are neither material nor labour. treatment decides
-- which side of the ledger they land on.
CREATE TABLE IF NOT EXISTS job_charges (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  amount double precision NOT NULL DEFAULT 0,
  -- BILLED = charged to customer, ABSORBED = our cost, INTERNAL = neither.
  treatment text NOT NULL DEFAULT 'BILLED',
  sortOrder int NOT NULL DEFAULT 0,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_job_charges_job ON job_charges(productionJobId);

-- customerFacing=false is the internal book record, which carries cost and
-- margin. true is the invoice, which must never carry them.
CREATE TABLE IF NOT EXISTS job_documents (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  documentNumber TEXT NOT NULL,
  customerFacing boolean NOT NULL DEFAULT true,
  -- Full frozen rendering, so a re-print reproduces the original exactly
  -- rather than recomputing from rows that may since have changed.
  snapshot jsonb NOT NULL,
  totalAmount double precision NOT NULL DEFAULT 0,
  issuedTo TEXT,
  issuedBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  issuedAt timestamptz NOT NULL DEFAULT now(),
  voidedAt timestamptz
);
CREATE INDEX IF NOT EXISTS idx_job_documents_job ON job_documents(productionJobId, issuedAt DESC);

-- ─────────────────────────────────────────────────────────────────────────────
-- STOCKTAKE
-- stockOnHand is a mutable counter and stock_movements an append-only log, but
-- nothing compared them. Real counts drift from the book number — mis-picks,
-- unrecorded offcuts, damage — and with no reconciliation the drift is invisible
-- until the books are wrong.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$ BEGIN
  CREATE TYPE stocktake_status AS ENUM ('DRAFT','IN_PROGRESS','COMPLETED','CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE stocktake_line_status AS ENUM ('PENDING','COUNTED','RECONCILED','SKIPPED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS stocktake_sessions (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  locationId TEXT REFERENCES stock_locations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  status stocktake_status NOT NULL DEFAULT 'DRAFT',
  scope TEXT NOT NULL DEFAULT 'CATEGORY',
  scopeValue TEXT,
  startedAt timestamptz NOT NULL DEFAULT now(),
  completedAt timestamptz,
  startedBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  completedBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  createdAt timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stocktake_sessions_org ON stocktake_sessions(organizationId, status, startedAt DESC);

CREATE TABLE IF NOT EXISTS stocktake_lines (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sessionId TEXT NOT NULL REFERENCES stocktake_sessions(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  -- Frozen when the count sheet was generated, so later movements cannot
  -- quietly change what "expected" means.
  expectedQty double precision NOT NULL DEFAULT 0,
  countedQty double precision,
  variance double precision,
  status stocktake_line_status NOT NULL DEFAULT 'PENDING',
  countedBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  countedAt timestamptz,
  note TEXT,
  adjustmentMovementId TEXT,
  CONSTRAINT stocktake_lines_unique UNIQUE (sessionId, materialId)
);
CREATE INDEX IF NOT EXISTS idx_stocktake_lines_session ON stocktake_lines(sessionId, status);

-- ─────────────────────────────────────────────────────────────────────────────
-- DOCUMENTS (quotes, invoices, receipts, supplier bills)
-- Internal bookkeeping only — no customer portal. direction says whose paper it
-- is: INBOUND is money coming in, OUTBOUND is money going out.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$ BEGIN
  CREATE TYPE document_direction AS ENUM ('INBOUND','OUTBOUND');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE document_type AS ENUM (
    'QUOTE','INVOICE','RECEIPT','CREDIT_NOTE','PURCHASE_ORDER','SUPPLIER_INVOICE','VOUCHER'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  direction document_direction NOT NULL,
  docType document_type NOT NULL,
  documentNumber TEXT NOT NULL,
  documentDate date NOT NULL,
  subtotal double precision NOT NULL DEFAULT 0,
  taxRate double precision NOT NULL DEFAULT 0,
  taxAmount double precision NOT NULL DEFAULT 0,
  totalAmount double precision NOT NULL DEFAULT 0,
  amountPaid double precision NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'KES',
  paymentMethod TEXT,
  referenceNumber TEXT,
  clientCompanyId TEXT REFERENCES client_companies(id) ON DELETE SET NULL,
  vendorId TEXT REFERENCES vendors(id) ON DELETE SET NULL,
  productionJobId TEXT REFERENCES production_jobs(id) ON DELETE SET NULL,
  purchaseOrderId TEXT REFERENCES purchase_orders(id) ON DELETE SET NULL,
  -- Scanned paper, photo of a receipt, or a generated PDF.
  fileUrl TEXT,
  fileName TEXT,
  notes TEXT,
  voidedAt timestamptz,
  createdBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT documents_number_unique UNIQUE (organizationId, docType, documentNumber)
);
CREATE INDEX IF NOT EXISTS idx_documents_org_date ON documents(organizationId, documentDate DESC);
CREATE INDEX IF NOT EXISTS idx_documents_customer ON documents(organizationId, clientCompanyId, documentDate DESC);
CREATE INDEX IF NOT EXISTS idx_documents_job ON documents(productionJobId);

-- Which receipt paid which invoice. Without this, one lump-sum payment against
-- several jobs leaves every job looking unpaid.
CREATE TABLE IF NOT EXISTS payment_allocations (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  receiptDocumentId TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  invoiceDocumentId TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  amount double precision NOT NULL,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_allocations_unique UNIQUE (receiptDocumentId, invoiceDocumentId)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- SEED DATA
-- ─────────────────────────────────────────────────────────────────────────────

-- A default shop per organization, so location-aware queries have something to
-- read on day one.
INSERT INTO stock_locations (id, organizationId, name, kind)
SELECT 'loc-' || o.id || '-shop', o.id, 'Main Shop', 'SHOP'
FROM organizations o
WHERE NOT EXISTS (
  SELECT 1 FROM stock_locations l WHERE l.organizationId = o.id
);

-- ─────────────────────────────────────────────────────────────────────────────
-- REPORTING VIEWS
-- ─────────────────────────────────────────────────────────────────────────────

-- Monthly margin trend for the profit charts.
CREATE OR REPLACE VIEW job_profit_trend AS
SELECT
  j.organizationId,
  date_trunc('month', j.costedAt)::date AS period,
  COUNT(*)::int AS jobsClosed,
  SUM(COALESCE(j.quotedAmount, 0)) AS revenue,
  SUM(COALESCE(j.totalMaterialCost, 0)) AS materialCost,
  SUM(COALESCE(j.totalLabourCost, 0)) AS labourCost,
  SUM(COALESCE(j.totalSubcontractCost, 0)) AS subcontractCost,
  SUM(COALESCE(j.totalJobCost, 0)) AS totalCost,
  SUM(COALESCE(j.grossMarginAmount, 0)) AS grossMargin,
  CASE WHEN SUM(COALESCE(j.quotedAmount, 0)) > 0
       THEN ROUND((SUM(COALESCE(j.grossMarginAmount, 0))
                   / SUM(COALESCE(j.quotedAmount, 0)) * 100)::numeric, 1)
       ELSE 0 END AS marginPct
FROM production_jobs j
WHERE j.costedAt IS NOT NULL
GROUP BY j.organizationId, date_trunc('month', j.costedAt)::date;

-- Which items keep going missing, and how far the book number can be trusted.
CREATE OR REPLACE VIEW stocktake_variance_summary AS
SELECT
  l.organizationId,
  l.materialId,
  m.name AS materialName,
  m.category,
  COUNT(*)::int AS timesCounted,
  COUNT(*) FILTER (WHERE l.variance IS DISTINCT FROM 0)::int AS timesVarianced,
  SUM(COALESCE(l.variance, 0)) AS netVariance,
  AVG(ABS(COALESCE(l.variance, 0))) AS avgAbsoluteVariance
FROM stocktake_lines l
JOIN stocktake_sessions s ON s.id = l.sessionId AND s.status = 'COMPLETED'
JOIN materials m ON m.id = l.materialId
GROUP BY l.organizationId, l.materialId, m.name, m.category;

-- What each customer still owes.
CREATE OR REPLACE VIEW customer_balances AS
SELECT
  d.organizationId,
  d.clientCompanyId,
  c.name AS customerName,
  SUM(CASE WHEN d.direction = 'INBOUND' AND d.docType IN ('INVOICE','CREDIT_NOTE')
           THEN d.totalAmount ELSE 0 END) AS invoiced,
  SUM(CASE WHEN d.direction = 'INBOUND' AND d.docType = 'RECEIPT'
           THEN d.totalAmount ELSE 0 END) AS received,
  SUM(CASE WHEN d.direction = 'INBOUND' AND d.docType IN ('INVOICE','CREDIT_NOTE')
           THEN d.totalAmount ELSE 0 END)
  - SUM(CASE WHEN d.direction = 'INBOUND' AND d.docType = 'RECEIPT'
             THEN d.totalAmount ELSE 0 END) AS balanceDue
FROM documents d
JOIN client_companies c ON c.id = d.clientCompanyId
WHERE d.clientCompanyId IS NOT NULL AND d.voidedAt IS NULL
GROUP BY d.organizationId, d.clientCompanyId, c.name;

-- ─────────────────────────────────────────────────────────────────────────────
-- Done. Canonical schema: fresh installs only.
-- To upgrade an existing database, run database/migrations/*.sql in order.
-- ─────────────────────────────────────────────────────────────────────────────
