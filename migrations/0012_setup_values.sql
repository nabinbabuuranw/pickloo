-- Owner setup values (Track B, 2027-01-02). Additive, no seed:
-- one row per owner-confirmed business fact (support hours, food
-- licence no., return/refund policy numbers, price-confirmation
-- snapshot, policy approval). No row = not confirmed yet = the
-- storefront hides the line instead of inventing a fact.
-- Credentials NEVER live here; they stay in env (Track A).
CREATE TABLE IF NOT EXISTS setup_values (
  key TEXT PRIMARY KEY CHECK (key IN (
    'support_hours', 'food_licence_no',
    'return_window_hours', 'refund_working_days',
    'prices_snapshot', 'prices_confirmed_at', 'policies_approved_at'
  )),
  value TEXT NOT NULL,
  updated_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
