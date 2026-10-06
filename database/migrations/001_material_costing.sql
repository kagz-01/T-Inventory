-- 001: Material costing, replenishment and sheet-goods attributes.
--
-- Why: src/app/api/reports/route.ts multiplies stockOnHand * costPerUnit and
-- src/app/materials/page.tsx writes costPerUnit, but no such column existed in
-- schema.sql. Valued reports were resolving costPerUnit to undefined and
-- reporting zero. These migrations are idempotent and safe to re-run — they
-- bring an existing database in line with what the application already reads
-- and writes, without touching rows that already have values.

-- Core costing -----------------------------------------------------------
ALTER TABLE materials ADD COLUMN IF NOT EXISTS costPerUnit double precision;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'KES';

-- Replenishment ---------------------------------------------------------
-- reorderThreshold alone is a guess. With an observed burn rate and a known
-- lead time the reorder point becomes arithmetic rather than opinion.
ALTER TABLE materials ADD COLUMN IF NOT EXISTS leadTimeDays double precision NOT NULL DEFAULT 0;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS safetyStock double precision NOT NULL DEFAULT 0;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS averageDailyUsage double precision NOT NULL DEFAULT 0;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS minOrderQuantity double precision NOT NULL DEFAULT 0;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS preferredVendorId text;

-- Sheet / roll goods ----------------------------------------------------
-- Signage consumables are cut from sheets. Recording the blank lets the
-- remnant tracker know what an offcut is worth and what it can still yield.
ALTER TABLE materials ADD COLUMN IF NOT EXISTS trackRemnants boolean NOT NULL DEFAULT false;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS sheetWidthMm double precision;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS sheetLengthMm double precision;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS thicknessMm double precision;

-- Cost snapshots --------------------------------------------------------
-- Cost must be frozen at the moment material is issued. Costing a past job
-- from today's supplier quote silently rewrites history every time a vendor
-- changes price.
ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS unitCost double precision;
ALTER TABLE production_materials ADD COLUMN IF NOT EXISTS unitCost double precision;

-- Cost history, so valuation does not depend on the current vendor quote.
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

CREATE INDEX IF NOT EXISTS material_costs_material_idx
  ON material_costs (organizationId, materialId, effectiveFrom DESC);