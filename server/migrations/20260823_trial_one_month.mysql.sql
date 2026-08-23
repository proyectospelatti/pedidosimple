-- Extiende únicamente las pruebas existentes que todavía conservan el plazo anterior.
-- No modifica comercios con suscripción activa, vencida, suspendida o cancelada.
UPDATE comercios
SET trial_ends_at = DATE_ADD(created_at, INTERVAL 1 MONTH),
    updated_at = CURRENT_TIMESTAMP
WHERE subscription_status = 'trial'
  AND (
    trial_ends_at IS NULL
    OR trial_ends_at < DATE_ADD(created_at, INTERVAL 1 MONTH)
  );
