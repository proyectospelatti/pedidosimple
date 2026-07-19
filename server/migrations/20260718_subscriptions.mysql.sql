-- Ejecutar una sola vez en la base MySQL existente antes de desplegar esta rama.
-- Los comercios ya creados se conservan como activos; solo los nuevos reciben prueba.

ALTER TABLE comercios
  ADD COLUMN subscription_status VARCHAR(32) NOT NULL DEFAULT 'active',
  ADD COLUMN trial_ends_at DATETIME NULL,
  ADD COLUMN paid_until DATETIME NULL,
  ADD COLUMN plan_id VARCHAR(64) NOT NULL DEFAULT 'pedidos',
  ADD COLUMN billing_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN billing_currency CHAR(3) NOT NULL DEFAULT 'ARS',
  ADD COLUMN subscription_notes TEXT NULL;

CREATE TABLE IF NOT EXISTS comercio_subscription_payments (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  comercio_id BIGINT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'ARS',
  payment_method VARCHAR(64) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'confirmed',
  period_from DATETIME NULL,
  period_until DATETIME NULL,
  paid_at DATETIME NULL,
  reference VARCHAR(255) NULL,
  notes TEXT NULL,
  created_by VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_subscription_payments_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE
);

CREATE INDEX idx_comercios_subscription_status ON comercios(subscription_status);
CREATE INDEX idx_subscription_payments_comercio_id ON comercio_subscription_payments(comercio_id);
CREATE INDEX idx_subscription_payments_paid_at ON comercio_subscription_payments(paid_at);
