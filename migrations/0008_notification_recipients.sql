-- Owner notification recipients, managed in Admin -> Settings.
-- Table wins over env fallback when enabled rows exist for a channel.
CREATE TABLE IF NOT EXISTS notification_recipients (
  id BIGSERIAL PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('email','whatsapp')),
  value TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (channel, value)
);
CREATE TABLE IF NOT EXISTS notification_recipients_seed (id INTEGER PRIMARY KEY);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM notification_recipients_seed WHERE id = 1) THEN
    INSERT INTO notification_recipients (channel, value, label) VALUES
      ('email','iconiquepickloo@gmail.com','Owner email'),
      ('whatsapp','9779716311232','Pickloo shop'),
      ('whatsapp','48459080527','Extra WhatsApp')
    ON CONFLICT (channel, value) DO NOTHING;
    INSERT INTO notification_recipients_seed (id) VALUES (1);
  END IF;
END $$;
