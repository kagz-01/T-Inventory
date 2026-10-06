-- 007: Leads table.
--
-- The application had /api/leads, a /leads screen, and a lead-to-task
-- conversion flow, but no table for any of it — the feature could not have
-- worked. schema.sql now defines it, but existing databases need this file.
--
-- There is a second problem it fixes. The leads API queried snake_case columns
-- (organization_id, created_at) while the /leads screen read camelCase
-- (lead.createdAt, lead.convertedTaskId). The two halves disagreed about the
-- table's shape. Everything here is camelCase to match the rest of the schema.
--
-- ORDER MATTERS. Legacy snake_case columns are renamed FIRST. Adding the
-- camelCase columns first would create `fullname` alongside an existing
-- `full_name`, and the rename would then be skipped as a name collision — the
-- data would be stranded in the old column while the app read a NULL new one.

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
  -- Set when the lead becomes a sourcing task. The lead row is kept so the
  -- original enquiry details stay attached to the work it turned into.
  convertedTaskId TEXT,
  convertedAt timestamptz,
  createdAt timestamptz NOT NULL DEFAULT now(),
  updatedAt timestamptz NOT NULL DEFAULT now()
);

-- ── Step 1: rename legacy snake_case columns to camelCase ──────────────────

DO $$
DECLARE
  pairs text[][] := ARRAY[
    ARRAY['organization_id',   'organizationid'],
    ARRAY['full_name',         'fullname'],
    ARRAY['preferred_date',    'preferreddate'],
    ARRAY['converted_task_id', 'convertedtaskid'],
    ARRAY['converted_at',      'convertedat'],
    ARRAY['created_at',        'createdat'],
    ARRAY['updated_at',        'updatedat']
  ];
  pair text[];
  legacy_exists boolean;
  target_exists boolean;
BEGIN
  FOREACH pair SLICE 1 IN ARRAY pairs LOOP
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name='leads' AND column_name = pair[1]
    ) INTO legacy_exists;

    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name='leads' AND lower(column_name) = pair[2]
    ) INTO target_exists;

    IF legacy_exists AND NOT target_exists THEN
      EXECUTE format('ALTER TABLE leads RENAME COLUMN %I TO %I', pair[1], pair[2]);
    END IF;
  END LOOP;
END $$;

-- ── Step 2: fill in columns a pre-existing table was missing ───────────────

-- After the renames these are no-ops for a legacy table, and additions for a
-- table created above.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS brand TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS service TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS message TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS convertedAt timestamptz;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS updatedAt timestamptz NOT NULL DEFAULT now();

-- A legacy table may have allowed NULLs that the canonical shape forbids.
-- Backfill before enforcing, so the constraint cannot fail on orphan rows.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='leads'
      AND lower(column_name)='organizationid' AND is_nullable='YES'
  ) THEN
    UPDATE leads SET organizationid = (SELECT id FROM organizations LIMIT 1)
    WHERE organizationid IS NULL;
    ALTER TABLE leads ALTER COLUMN organizationid SET NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM leads WHERE fullname IS NULL
  ) THEN
    UPDATE leads SET fullname = COALESCE(email, 'Unknown') WHERE fullname IS NULL;
    ALTER TABLE leads ALTER COLUMN fullname SET NOT NULL;
  END IF;
END $$;

-- ── Step 3: FK to sourcing_tasks, which must exist first ──────────────────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leads_converted_task_fk'
  ) THEN
    ALTER TABLE leads
      ADD CONSTRAINT leads_converted_task_fk
      FOREIGN KEY (convertedtaskid) REFERENCES sourcing_tasks(id) ON DELETE SET NULL;
  END IF;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_leads_org_created ON leads(organizationId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(organizationId, status);