-- Account order claims (Option B guest checkout, 2027-01-01). Additive.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS claimed_via TEXT;
CREATE TABLE IF NOT EXISTS order_claim_codes (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  consumed_at TIMESTAMPTZ
);
