-- Canjes atómicos de cupones de uso único.
-- Ejecutar una sola vez en Hostinger, después de las migraciones anteriores.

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

-- Conserva también los cupones de uso único que ya aparecían en pedidos
-- históricos. Los códigos no válidos bajo el formato actual se ignoran.
INSERT IGNORE INTO comercio_coupon_redemptions (comercio_id, coupon_code, pedido_id)
SELECT
  comercio_id,
  UPPER(JSON_UNQUOTE(JSON_EXTRACT(pago_json, '$.cupon.codigo'))),
  id
FROM pedidos
WHERE rechazado = 0
  AND JSON_VALID(pago_json)
  AND JSON_UNQUOTE(JSON_EXTRACT(pago_json, '$.cupon.codigo')) REGEXP '^[A-Za-z0-9_-]{3,32}$';
