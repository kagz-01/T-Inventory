-- 004: Stocktake and variance reconciliation.
--
-- materials.stockOnHand is a mutable counter and stock_movements is an
-- append-only log, but nothing ever compared them. Real counts drift from the
-- book number — mis-picks, unrecorded offcuts, damage — and with no
-- reconciliation there is no way to see the drift until the books are wrong.
--
-- A stocktake records what was expected and what was actually counted. The
-- variance is the signal; adjusting stockOnHand is a deliberate, logged act.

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

CREATE INDEX IF NOT EXISTS stocktake_sessions_org_idx
  ON stocktake_sessions (organizationId, status, startedAt DESC);

CREATE TABLE IF NOT EXISTS stocktake_lines (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sessionId TEXT NOT NULL REFERENCES stocktake_sessions(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,

  -- Frozen at the time the count sheet was generated, so later stock movements
  -- cannot quietly change what "expected" means.
  expectedQty double precision NOT NULL DEFAULT 0,
  countedQty double precision,
  variance double precision,

  status stocktake_line_status NOT NULL DEFAULT 'PENDING',
  countedBy TEXT REFERENCES users(id) ON DELETE SET NULL,
  countedAt timestamptz,
  note TEXT,

  -- The ADJUSTED movement written when this line was reconciled, if any.
  adjustmentMovementId TEXT,

  CONSTRAINT stocktake_lines_unique UNIQUE (sessionId, materialId)
);

CREATE INDEX IF NOT EXISTS stocktake_lines_session_idx
  ON stocktake_lines (sessionId, status);

-- Variance history, for the accuracy report that tells you whether the book
-- number can be trusted and which items keep going missing.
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