-- Indice para mantener rapida la bandeja de pedidos al crecer la cantidad de comercios.
-- Ejecutar una sola vez en la base MySQL existente antes de desplegar esta version.

CREATE INDEX idx_pedidos_comercio_created_at
  ON pedidos(comercio_id, created_at);
