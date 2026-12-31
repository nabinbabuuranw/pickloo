-- CHECK constraints after verifying distinct values are within the sets.
-- Runtime bootstrap adds these only when existing data already complies.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM orders WHERE status NOT IN ('pending','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled','return_requested','returned','refunded'))
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_status_check') THEN
    ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('pending','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled','return_requested','returned','refunded'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM orders WHERE payment_status NOT IN ('pending','payment_pending','paid','collected','refunded','failed'))
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_payment_status_check') THEN
    ALTER TABLE orders ADD CONSTRAINT orders_payment_status_check CHECK (payment_status IN ('pending','payment_pending','paid','collected','refunded','failed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM orders WHERE total_paisa < 0 OR subtotal_paisa < 0 OR discount_paisa < 0 OR delivery_paisa < 0)
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_amounts_check') THEN
    ALTER TABLE orders ADD CONSTRAINT orders_amounts_check CHECK (total_paisa >= 0 AND subtotal_paisa >= 0 AND discount_paisa >= 0 AND delivery_paisa >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM order_items WHERE quantity <= 0 OR unit_price_paisa < 0)
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='order_items_amounts_check') THEN
    ALTER TABLE order_items ADD CONSTRAINT order_items_amounts_check CHECK (quantity > 0 AND unit_price_paisa >= 0);
  END IF;
END $$;
