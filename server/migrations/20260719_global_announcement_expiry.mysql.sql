-- Avisos globales con vencimiento opcional.
-- Ejecutar despues de 20260718_global_announcements.mysql.sql.

ALTER TABLE global_announcements
  ADD COLUMN expires_at DATETIME NULL AFTER active;

CREATE INDEX idx_global_announcements_expiry
  ON global_announcements(active, expires_at);
