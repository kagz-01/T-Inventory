-- 006: Customers as real entities, work sessions, and stored documents.
--
-- Two problems this resolves:
--
-- 1. There were two unlinked ideas of a customer. client_companies is the CRM
--    record (with lifecycle/retention data), while customer_orders stored the
--    customer as a free-text name with no foreign key. "Family Bank" therefore
--    existed as a real record in one table and as hand-typed text on every
--    order in another, so searching for a customer's full history missed any
--    order whose name was spelled differently. customer_orders.customerId now
--    points at the single customer record.
--
-- 2. A job is worked over several days by several people. job_labour recorded
--    hours per person per day but nothing represented the day itself, so
--    "what did we do on Tuesday on the Family Bank job" had no answer.
--
-- Everything here is additive and nullable where it must be, so existing rows
-- keep working while the free-text names are reconciled by hand.

ALTER TABLE customer_orders ADD COLUMN IF NOT EXISTS customerId text;
ALTER TABLE customer_orders ADD COLUMN IF NOT EXISTS locationAddress text;

-- Backstop until the manual reconciliation below is done: searching a customer
-- by name must still find legacy rows that have no customerId yet.
CREATE INDEX IF NOT EXISTS customer_orders_name_idx
  ON customer_orders (organizationId, lower(customerName));
CREATE INDEX IF NOT EXISTS customer_orders_customer_idx
  ON customer_orders (organizationId, customerId);

-- Reconciliation aid: list the distinct names on orders that are not yet
-- linked to a customer record. Run this, match the names by hand, then
-- UPDATE customer_orders SET customerId = '<id>' WHERE customerName = '...'.
-- CREATE EXTENSION IF NOT EXISTS pg_trgm;
-- SELECT customerName, count(*) AS orders, sum(COALESCE(quotedAmount,0)) AS value
-- FROM customer_orders
-- WHERE customerId IS NULL
-- GROUP BY customerName
-- ORDER BY value DESC;

DO $$ BEGIN
  ALTER TABLE customer_orders
    ADD CONSTRAINT customer_orders_customer_fk
    FOREIGN KEY (customerId) REFERENCES client_companies(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- A day of work on a job. Multiple per job is normal — a signage job is rarely
-- delivered in one visit.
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

CREATE INDEX IF NOT EXISTS job_sessions_job_idx
  ON job_sessions (productionJobId, sessionDate);
CREATE INDEX IF NOT EXISTS job_sessions_org_date_idx
  ON job_sessions (organizationId, sessionDate DESC);

ALTER TABLE job_labour ADD COLUMN IF NOT EXISTS jobSessionId text;

-- ---------------------------------------------------------------------------
-- Documents: every quote, invoice, receipt and supplier bill, in one place.
--
-- Internal bookkeeping only — no customer portal. direction says whose paper it
-- is: INBOUND is money coming in (we invoice, they pay), OUTBOUND is money
-- going out (we buy, supplier bills us). Storing both is what lets the boss
-- answer "what did Family Bank pay us, and when" without a shoebox.
-- ---------------------------------------------------------------------------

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

  -- What the document is about. A receipt may reference a job without being
  -- attached to one; a customer may have documents across many jobs.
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

CREATE INDEX IF NOT EXISTS documents_org_date_idx
  ON documents (organizationId, documentDate DESC);
CREATE INDEX IF NOT EXISTS documents_customer_idx
  ON documents (organizationId, clientCompanyId, documentDate DESC);
CREATE INDEX IF NOT EXISTS documents_job_idx
  ON documents (productionJobId);

-- Which receipt paid which invoice. Without this, a customer paying one lump
-- sum against several jobs leaves every job looking unpaid.
CREATE TABLE IF NOT EXISTS payment_allocations (
  id TEXT PRIMARY KEY,
  organizationId TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  receiptDocumentId TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  invoiceDocumentId TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  amount double precision NOT NULL,
  createdAt timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_allocations_unique UNIQUE (receiptDocumentId, invoiceDocumentId)
);

-- Outstanding balance per customer. Sum of invoices less receipts allocated to
-- them — the number that actually tells you who owes you money.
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

-- Compliance: a Kenyan tax invoice must carry the supplier's KRA PIN, and the
-- PIN is currently recorded nowhere.
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS taxPin TEXT;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS legalName TEXT;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS addressLine TEXT;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS vatRegistered boolean NOT NULL DEFAULT false;