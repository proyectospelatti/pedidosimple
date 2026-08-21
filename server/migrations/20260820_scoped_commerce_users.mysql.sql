-- Permite repetir el mismo usuario en comercios diferentes.
-- Ejecutar una sola vez en la base MySQL/MariaDB existente antes de desplegar esta version.
-- El valor 0 mantiene a los superadministradores dentro de un ambito global unico.
-- Se usa una columna comun (en vez de GENERATED) porque algunas versiones de MariaDB
-- no permiten referenciar comercio_id dentro de una columna generada.

ALTER TABLE panel_users
  DROP INDEX uq_panel_users_usuario_role,
  ADD COLUMN auth_scope_id BIGINT NOT NULL DEFAULT 0 AFTER activo;

UPDATE panel_users
SET auth_scope_id = IFNULL(comercio_id, 0);

ALTER TABLE panel_users
  ADD UNIQUE KEY uq_panel_users_scope_usuario_role (auth_scope_id, usuario, role);
