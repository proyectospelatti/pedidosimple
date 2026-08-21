-- Tokens de un solo uso para recuperar contrasenas y verificar correos.
-- Ejecutar una sola vez antes de habilitar las rutas publicas de recuperacion.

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
