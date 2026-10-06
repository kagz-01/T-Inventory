-- 002: Stock locations.
--
-- A signage team holds stock in more than one place — the fab shop, an install
-- van, a WIP rack. A single org-wide number cannot represent that, so material
-- "on hand" includes stock nobody at the shop can reach.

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

CREATE INDEX IF NOT EXISTS stock_locations_org_idx
  ON stock_locations (organizationId, active);

-- Quantity on hand for a material at a location. materials.stockOnHand remains
-- the org-wide total for backwards compatibility with existing reports.
CREATE TABLE IF NOT EXISTS material_location_stock (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  locationId TEXT NOT NULL REFERENCES stock_locations(id) ON DELETE CASCADE,
  materialId TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  quantity double precision NOT NULL DEFAULT 0,
  updatedAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT material_location_stock_unique UNIQUE (locationId, materialId)
);

CREATE INDEX IF NOT EXISTS material_location_stock_material_idx
  ON material_location_stock (organizationId, materialId);

ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS locationId text;
ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS destinationLocationId text;

-- Seed a default shop per organization and park existing stock there, so
-- location-aware queries have something to read on day one.
INSERT INTO stock_locations (id, organizationId, name, kind)
SELECT 'loc-' || o.id || '-shop', o.id, 'Main Shop', 'SHOP'
FROM organizations o
WHERE NOT EXISTS (
  SELECT 1 FROM stock_locations l WHERE l.organizationId = o.id
);

INSERT INTO material_location_stock (id, organizationId, locationId, materialId, quantity)
SELECT
  'mls-' || m.id,
  m.organizationId,
  'loc-' || m.organizationId || '-shop',
  m.id,
  m.stockOnHand
FROM materials m
WHERE m.stockOnHand <> 0
  AND NOT EXISTS (
    SELECT 1 FROM material_location_stock s WHERE s.materialId = m.id
  );