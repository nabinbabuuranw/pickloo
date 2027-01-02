-- Checkout funnel (sign-in after details): counts only, no PII.
CREATE TABLE IF NOT EXISTS checkout_events (
  id BIGSERIAL PRIMARY KEY,
  attempt_id TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN
    ('details_valid','auth_shown','auth_done','order_created','auth_abandoned')),
  payment_method TEXT NOT NULL DEFAULT '',
  item_count INTEGER NOT NULL DEFAULT 0,
  subtotal_paisa INTEGER NOT NULL DEFAULT 0,
  user_agent_class TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS checkout_events_event_idx ON checkout_events (event, created_at);
