-- Precios globales editables de los planes de PedidoSimple.
-- Ejecutar una sola vez en la base MySQL existente antes de desplegar esta version.

CREATE TABLE IF NOT EXISTS subscription_plan_settings (
  plan_id VARCHAR(64) PRIMARY KEY,
  amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'ARS',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_subscription_plan_settings_id CHECK (plan_id IN ('pedidos', 'pedidos_mesas')),
  CONSTRAINT chk_subscription_plan_settings_amount CHECK (amount >= 0)
);

INSERT INTO subscription_plan_settings (plan_id, amount, currency) VALUES
  ('pedidos', 25000, 'ARS'),
  ('pedidos_mesas', 50000, 'ARS')
ON DUPLICATE KEY UPDATE plan_id = VALUES(plan_id);
