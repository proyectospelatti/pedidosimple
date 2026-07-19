-- Ejecutar una sola vez en una base que ya tenga la migracion de suscripciones.
-- Guarda la relacion comercio <-> suscripcion Mercado Pago y evita acreditar
-- dos veces la misma cuota si Mercado Pago reintenta un webhook.

CREATE TABLE IF NOT EXISTS comercio_mercadopago_subscriptions (
  comercio_id BIGINT NOT NULL PRIMARY KEY,
  preapproval_id VARCHAR(128) NOT NULL UNIQUE,
  payer_email VARCHAR(255) NOT NULL,
  checkout_url TEXT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  last_payment_id VARCHAR(128) NULL,
  last_payment_status VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_mp_subscription_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comercio_subscription_webhook_events (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_key VARCHAR(191) NOT NULL UNIQUE,
  comercio_id BIGINT NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  resource_id VARCHAR(128) NOT NULL,
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_subscription_webhook_event_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE
);

CREATE INDEX idx_mp_subscription_status ON comercio_mercadopago_subscriptions(status);
