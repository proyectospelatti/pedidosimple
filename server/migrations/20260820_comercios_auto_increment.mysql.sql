-- La base genera IDs atomicas y evita colisiones cuando se registran comercios en simultaneo.
-- Ejecutar una sola vez en la base MySQL existente antes de desplegar esta version.

ALTER TABLE comercios
  MODIFY COLUMN id BIGINT NOT NULL AUTO_INCREMENT;
