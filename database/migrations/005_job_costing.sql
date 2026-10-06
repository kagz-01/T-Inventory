-- 005: Job costing — labour, subcontract and the printable record.
--
-- For a fabricator, material is not the cost. Cutting, welding, printing and
-- installing is. This adds the layers needed for a job card to be a real
-- accountability record: material with an evidence photo, labour by person and
-- date at a snapshotted rate, subcontract charges, and a stored document that
-- can be re-printed long after the job closed.
--
-- Every money column here is a snapshot, never a live reference. The boss
-- types costs manually and prices move constantly; a closed job must not
-- restate itself when a material's current price is edited.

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

CREATE INDEX IF NOT EXISTS labour_rates_lookup_idx
  ON labour_rates (organizationId, userId, effectiveFrom DESC);

-- Labour booked against a job: who, which day, how long, at what rate.
CREATE TABLE IF NOT EXISTS job_labour (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  userId TEXT REFERENCES users(id) ON DELETE SET NULL,

  -- The day the work happened, which is what the record is audited against.
  workedOn date NOT NULL,
  hours double precision NOT NULL,

  -- Snapshotted so a later pay rise or rate correction cannot rewrite history.
  hourlyRate double precision NOT NULL,
  description TEXT,

  createdBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  createdAt timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS job_labour_job_idx
  ON job_labour (productionJobId, workedOn);
CREATE INDEX IF NOT EXISTS job_labour_user_idx
  ON job_labour (organizationId, userId, workedOn);

-- Work sent out (embroidery, screen print) — cost that lands on the job but
-- never touches materials.stockOnHand.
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

CREATE INDEX IF NOT EXISTS job_subcontract_job_idx
  ON job_subcontract (productionJobId);

-- Evidence for a material line: the physical sheet or blank that went in.
ALTER TABLE production_materials ADD COLUMN IF NOT EXISTS photoUrl text;
ALTER TABLE production_materials ADD COLUMN IF NOT EXISTS description TEXT;

-- Free-text charge lines (delivery, site prep, design) that are not materials
-- and not labour but still belong on the customer's invoice.
CREATE TABLE IF NOT EXISTS job_charges (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  productionJobId TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  amount double precision NOT NULL DEFAULT 0,
  -- Charged to the customer, absorbed by us, or internal only. Internal lines
  -- never appear on a customer-facing document.
  treatment text NOT NULL DEFAULT 'BILLED',
  sortOrder int NOT NULL DEFAULT 0,
  createdAt timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS job_charges_job_idx
  ON job_charges (productionJobId);

-- The frozen totals for a job once the boss signs it off. Reports read these
-- rather than re-deriving from live rows, so a closed job stays closed.
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS quotedAmount double precision;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS costedAt timestamptz;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS costedBy TEXT;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS totalMaterialCost double precision;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS totalLabourCost double precision;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS totalSubcontractCost double precision;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS totalChargesCost double precision;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS totalJobCost double precision;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS grossMarginAmount double precision;
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS grossMarginPct double precision;

-- Issued documents. customerFacing=false is the internal book record, which
-- carries cost and margin; true is the invoice, which must never carry them.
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

CREATE INDEX IF NOT EXISTS job_documents_job_idx
  ON job_documents (productionJobId, issuedAt DESC);

-- Monthly rollup for the trend charts. Refreshed on job close.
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