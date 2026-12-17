CREATE TABLE IF NOT EXISTS comercios (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(255) NOT NULL,
  siglas VARCHAR(64) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  color VARCHAR(64) NOT NULL,
  text_color VARCHAR(64) NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  descripcion TEXT NOT NULL,
  contacto_json LONGTEXT NOT NULL,
  menu_json LONGTEXT NOT NULL,
  envios_json LONGTEXT NOT NULL,
  pagos_json LONGTEXT NOT NULL,
  soft_deleted TINYINT(1) NOT NULL DEFAULT 0,
  soft_deleted_at DATETIME NULL,
  mitad_item_requerido TINYINT(1) NOT NULL DEFAULT 0,
  forzar_cierre TINYINT(1) NOT NULL DEFAULT 0,
  tiempo_cancelacion INT NOT NULL DEFAULT 0,
  menu_tema VARCHAR(64) NOT NULL DEFAULT 'clasico',
  menu_fuente VARCHAR(64) NOT NULL DEFAULT 'default',
  banner_estilo VARCHAR(64) NOT NULL DEFAULT 'completo',
  logo_url LONGTEXT NULL,
  color_primario VARCHAR(64) NULL,
  color_texto VARCHAR(64) NULL,
  color_fondo VARCHAR(64) NULL,
  color_card VARCHAR(64) NULL,
  color_texto_general VARCHAR(64) NULL,
  color_borde_btn VARCHAR(64) NULL,
  subscription_status VARCHAR(32) NOT NULL DEFAULT 'active',
  trial_ends_at DATETIME NULL,
  paid_until DATETIME NULL,
  plan_id VARCHAR(64) NOT NULL DEFAULT 'pedidos',
  billing_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  billing_currency CHAR(3) NOT NULL DEFAULT 'ARS',
  subscription_notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pedidos (
  id BIGINT PRIMARY KEY,
  comercio_id BIGINT NOT NULL,
  estado VARCHAR(64) NOT NULL,
  hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  cliente_json LONGTEXT NOT NULL,
  items_json LONGTEXT NOT NULL,
  envio_json LONGTEXT NOT NULL,
  pago_json LONGTEXT NOT NULL,
  total DECIMAL(12,2) NOT NULL DEFAULT 0,
  rechazado TINYINT(1) NOT NULL DEFAULT 0,
  urgente TINYINT(1) NOT NULL DEFAULT 0,
  delivery_at DATETIME NULL,
  delivery_user_id VARCHAR(255) NULL,
  tracking_token VARCHAR(128) NULL,
  notas_internas TEXT NULL,
  nota_interna TEXT NULL,
  nota_interna_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_pedidos_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comercio_coupon_redemptions (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  comercio_id BIGINT NOT NULL,
  coupon_code VARCHAR(32) NOT NULL,
  pedido_id BIGINT NOT NULL,
  redeemed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_coupon_redemption_once (comercio_id, coupon_code),
  UNIQUE KEY uq_coupon_redemption_pedido (pedido_id),
  CONSTRAINT fk_coupon_redemptions_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE,
  CONSTRAINT fk_coupon_redemptions_pedido FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS panel_users (
  user_id VARCHAR(255) PRIMARY KEY,
  role VARCHAR(32) NOT NULL,
  comercio_id BIGINT NULL,
  nombre VARCHAR(255) NOT NULL,
  usuario VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  password_salt VARCHAR(255) NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  -- Se guarda explicitamente para mantener compatibilidad con MariaDB de Hostinger.
  -- 0 identifica el ambito global de los superadministradores.
  auth_scope_id BIGINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_panel_users_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE SET NULL,
  CONSTRAINT chk_panel_users_role CHECK (role IN ('superadmin', 'comercio', 'delivery', 'mozo')),
  UNIQUE KEY uq_panel_users_scope_usuario_role (auth_scope_id, usuario, role)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  comercio_id BIGINT NULL,
  actor_user_id VARCHAR(255) NULL,
  actor_role VARCHAR(32) NOT NULL DEFAULT 'system',
  actor_name VARCHAR(255) NOT NULL DEFAULT 'Sistema',
  action VARCHAR(64) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(255) NULL,
  summary VARCHAR(500) NOT NULL,
  before_json LONGTEXT NULL,
  after_json LONGTEXT NULL,
  reversible TINYINT(1) NOT NULL DEFAULT 0,
  restored_at DATETIME NULL,
  restored_by VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_comercio_created (comercio_id, created_at),
  INDEX idx_audit_entity (entity_type, entity_id),
  INDEX idx_audit_reversible (reversible, restored_at)
);

CREATE TABLE IF NOT EXISTS account_security_tokens (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  purpose VARCHAR(32) NOT NULL,
  user_id VARCHAR(255) NOT NULL,
  email VARCHAR(254) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_account_security_tokens_hash (token_hash),
  KEY idx_account_security_tokens_user_purpose (user_id, purpose, created_at),
  KEY idx_account_security_tokens_expiry (expires_at, used_at),
  CONSTRAINT chk_account_security_tokens_purpose CHECK (purpose IN ('password_reset', 'email_verification'))
);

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

CREATE TABLE IF NOT EXISTS delivery_users (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  comercio_id BIGINT NOT NULL,
  nombre VARCHAR(255) NOT NULL DEFAULT '',
  usuario VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL DEFAULT '',
  password_salt VARCHAR(255) NOT NULL DEFAULT '',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_delivery_users_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE,
  UNIQUE KEY uq_delivery_users_usuario (comercio_id, usuario)
);

CREATE TABLE IF NOT EXISTS mozo_users (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  comercio_id BIGINT NOT NULL,
  nombre VARCHAR(255) NOT NULL DEFAULT '',
  usuario VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL DEFAULT '',
  password_salt VARCHAR(255) NOT NULL DEFAULT '',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  permissions_json LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_mozo_users_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE,
  UNIQUE KEY uq_mozo_users_usuario (comercio_id, usuario)
);

CREATE TABLE IF NOT EXISTS comercio_payment_settings (
  comercio_id BIGINT PRIMARY KEY,
  mp_public_key TEXT NOT NULL,
  mp_access_token TEXT NOT NULL,
  mp_use_sandbox TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_comercio_payment_settings_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE
);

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

CREATE TABLE IF NOT EXISTS global_announcements (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  message VARCHAR(500) NOT NULL,
  tone VARCHAR(16) NOT NULL DEFAULT 'info',
  active TINYINT(1) NOT NULL DEFAULT 1,
  expires_at DATETIME NULL,
  created_by VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  comercio_id BIGINT NULL,
  user_id VARCHAR(255) NULL,
  usuario VARCHAR(255) NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  user_agent VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_push_subscriptions_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE,
  UNIQUE KEY uq_push_subscriptions_endpoint (endpoint(255))
);

CREATE TABLE IF NOT EXISTS pedido_push_events (
  pedido_id BIGINT PRIMARY KEY,
  notified_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pedido_push_events_pedido FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comercio_mesas_state (
  comercio_id BIGINT PRIMARY KEY,
  layout_json LONGTEXT NOT NULL,
  cuentas_json LONGTEXT NOT NULL,
  historial_json LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_comercio_mesas_state_comercio FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE
);

CREATE INDEX idx_pedidos_comercio_id ON pedidos(comercio_id);
CREATE INDEX idx_pedidos_estado ON pedidos(estado);
CREATE INDEX idx_pedidos_hora ON pedidos(hora);
CREATE INDEX idx_pedidos_comercio_estado ON pedidos(comercio_id, estado);
CREATE INDEX idx_pedidos_comercio_created_at ON pedidos(comercio_id, created_at);
CREATE UNIQUE INDEX uq_pedidos_tracking_token ON pedidos(tracking_token);
CREATE INDEX idx_panel_users_comercio_id ON panel_users(comercio_id);
CREATE INDEX idx_panel_users_usuario ON panel_users(usuario);
CREATE INDEX idx_delivery_users_comercio_id ON delivery_users(comercio_id);
CREATE INDEX idx_mozo_users_comercio_id ON mozo_users(comercio_id);
CREATE INDEX idx_push_subscriptions_comercio_id ON push_subscriptions(comercio_id);
CREATE INDEX idx_push_subscriptions_enabled ON push_subscriptions(enabled);
CREATE INDEX idx_push_subscriptions_usuario ON push_subscriptions(usuario);
CREATE INDEX idx_comercio_mesas_state_updated_at ON comercio_mesas_state(updated_at);
CREATE INDEX idx_comercios_subscription_status ON comercios(subscription_status);
CREATE INDEX idx_subscription_payments_comercio_id ON comercio_subscription_payments(comercio_id);
CREATE INDEX idx_subscription_payments_paid_at ON comercio_subscription_payments(paid_at);
CREATE INDEX idx_mp_subscription_status ON comercio_mercadopago_subscriptions(status);
CREATE INDEX idx_global_announcements_active ON global_announcements(active, created_at);
CREATE INDEX idx_global_announcements_expiry ON global_announcements(active, expires_at);
CREATE TABLE IF NOT EXISTS comercio_staff_pin (
  id CHAR(36) PRIMARY KEY,
  comercio_id BIGINT NOT NULL,
  role VARCHAR(12) NOT NULL,
  nombre VARCHAR(80) NOT NULL,
  apellido VARCHAR(80) NOT NULL,
  pin_hash CHAR(64) NULL,
  UNIQUE KEY uq_staff_pin (comercio_id,pin_hash),
  FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS comercio_staff_session (
  token_hash CHAR(64) PRIMARY KEY,
  staff_id CHAR(36) NOT NULL,
  expires_at DATETIME NOT NULL,
  INDEX (expires_at),
  FOREIGN KEY (staff_id) REFERENCES comercio_staff_pin(id) ON DELETE CASCADE
);
