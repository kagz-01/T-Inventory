-- 003: Offcuts / remnants.
--
-- Signage material is bought as sheets and consumed as parts. Issuing a job
-- used to mean decrementing a whole sheet — which overstates the cost of every
-- job — with nowhere to record the usable remainder, so reusable offcuts were
-- invisible and got re-bought. This tracks the remainder as real stock with a
-- real allocated cost, so material yield per job becomes measurable.

DO $$ BEGIN
  CREATE TYPE remnant_status AS ENUM ('AVAILABLE','RESERVED','CONSUMED','SCRAPPED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS material_remnants (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  locationId TEXT REFERENCES stock_locations(id) ON DELETE SET NULL,

  -- Where this offcut came from.
  sourceJobId TEXT REFERENCES production_jobs(id) ON DELETE SET NULL,
  sourceMovementId TEXT,

  -- Physical size of the offcut. areaMm2 is stored so yield and bin-packing
  -- queries do not have to recompute width * length on every row.
  widthMm double precision NOT NULL,
  lengthMm double precision NOT NULL,
  areaMm2 double precision NOT NULL DEFAULT 0,

  status remnant_status NOT NULL DEFAULT 'AVAILABLE',

  -- Cost carried over from the parent sheet, pro-rated by area. This is what
  -- makes a remnant worth something on the balance sheet instead of scrap.
  allocatedCost double precision NOT NULL DEFAULT 0,
  parentAreaMm2 double precision,

  notes TEXT,
  createdBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  createdAt timestamptz NOT NULL DEFAULT now(),
  consumedAt timestamptz,
  scrapReason TEXT
);

CREATE INDEX IF NOT EXISTS material_remnants_available_idx
  ON material_remnants (organizationId, materialId, status);

CREATE INDEX IF NOT EXISTS material_remnants_location_idx
  ON material_remnants (locationId, status);

-- The offcut a job produced, linked from the consumption record.
ALTER TABLE production_materials ADD COLUMN IF NOT EXISTS remnantId text;

-- Sheets consumed vs. remnant returned, per job. Kept as a stored value so
-- yield reporting is a simple aggregate rather than a join over geometry.
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS materialYieldPct double precision;