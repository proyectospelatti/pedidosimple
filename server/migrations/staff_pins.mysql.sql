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
