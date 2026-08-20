-- Permisos operativos configurables para usuarios de salón.
ALTER TABLE mozo_users
  ADD COLUMN permissions_json LONGTEXT NULL AFTER activo;
