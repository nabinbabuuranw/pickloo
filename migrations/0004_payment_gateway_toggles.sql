-- 0004_payment_gateway_toggles.sql (2026-12-28)
-- Owner on/off toggles for eSewa/Khalti/Fonepay. Default {} = all off;
-- a gateway shows at checkout only when env-configured AND toggled on.
-- Additive, safe on live DB. Rollback: leave in place.
ALTER TABLE store_settings
  ADD COLUMN IF NOT EXISTS payment_gateways JSONB NOT NULL DEFAULT '{}'::jsonb;
