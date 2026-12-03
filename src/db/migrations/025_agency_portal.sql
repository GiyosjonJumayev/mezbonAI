-- A web portal for agencies that sell our providers' offers: they sign in with their key, book for their travellers,
-- and get a numbered invoice for each month.

-- What goes on an invoice to the agency.
ALTER TABLE resellers
  ADD COLUMN legal_name TEXT CHECK (char_length(legal_name) BETWEEN 1 AND 160),
  ADD COLUMN inn        TEXT CHECK (inn ~ '^\d{9}$'),
  ADD COLUMN address    TEXT CHECK (char_length(address) BETWEEN 1 AND 240),
  ADD COLUMN email      TEXT CHECK (char_length(email) BETWEEN 3 AND 254);

-- A signed-in agency browser. Only the hash of the cookie is kept.
CREATE TABLE agency_sessions (
  token_hash  BYTEA PRIMARY KEY,
  reseller_id TEXT NOT NULL REFERENCES resellers(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX agency_sessions_reseller ON agency_sessions(reseller_id);

-- One invoice per agency and month, numbered without gaps in the order they are issued.
-- The lines are kept as they were on the day of issue, so a later change never rewrites a sent invoice.
CREATE SEQUENCE agency_invoice_no;
CREATE TABLE agency_invoices (
  id          TEXT PRIMARY KEY,
  number      BIGINT NOT NULL UNIQUE,
  reseller_id TEXT NOT NULL REFERENCES resellers(id),
  month       DATE NOT NULL CHECK (extract(day FROM month) = 1),
  lines       JSONB NOT NULL CHECK (jsonb_typeof(lines) = 'array'),
  gross_uzs   BIGINT NOT NULL CHECK (gross_uzs >= 0),
  commission_uzs BIGINT NOT NULL CHECK (commission_uzs >= 0),
  payable_uzs BIGINT NOT NULL CHECK (payable_uzs >= 0),
  buyer       JSONB NOT NULL,
  seller      JSONB NOT NULL,
  issued_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at     TIMESTAMPTZ,
  UNIQUE (reseller_id, month),
  CHECK (gross_uzs - commission_uzs = payable_uzs)
);
