INSERT INTO plans
  (code, name, description, monthly_price, annual_price, currency, trial_days, is_recommended, status)
VALUES
  ('BASIC', 'Básico', 'Para ranchos pequeños que comienzan su transformación digital', 499.00, 4970.00, 'MXN', 10, 0, 'ACTIVE'),
  ('STANDARD', 'Estándar', 'Control veterinario y alimentación para operaciones medianas', 899.00, 8950.00, 'MXN', 10, 1, 'ACTIVE'),
  ('PREMIUM', 'Premium', 'Gestión completa para empresas con múltiples ranchos', 1499.00, 14930.00, 'MXN', 10, 0, 'ACTIVE'),
  ('PLATINUM', 'Platinum', 'Solución empresarial sin límites y soporte dedicado', 2499.00, 24890.00, 'MXN', 10, 0, 'ACTIVE')
ON DUPLICATE KEY UPDATE
  name = VALUES(name), description = VALUES(description), monthly_price = VALUES(monthly_price),
  annual_price = VALUES(annual_price), currency = VALUES(currency), trial_days = VALUES(trial_days),
  is_recommended = VALUES(is_recommended), status = VALUES(status);

INSERT INTO plan_limits (plan_id, limit_code, limit_value)
SELECT id, 'MEMBERS', CASE code WHEN 'BASIC' THEN 3 WHEN 'STANDARD' THEN 5 WHEN 'PREMIUM' THEN 10 ELSE 15 END
FROM plans p WHERE status = 'ACTIVE'
ON DUPLICATE KEY UPDATE limit_value = VALUES(limit_value);

INSERT INTO plan_limits (plan_id, limit_code, limit_value)
SELECT id, 'RANCHES', CASE code WHEN 'BASIC' THEN 1 WHEN 'STANDARD' THEN 2 WHEN 'PREMIUM' THEN 5 ELSE -1 END
FROM plans p WHERE status = 'ACTIVE'
ON DUPLICATE KEY UPDATE limit_value = VALUES(limit_value);

INSERT INTO plan_limits (plan_id, limit_code, limit_value)
SELECT id, 'ANIMALS', CASE code WHEN 'BASIC' THEN 200 WHEN 'STANDARD' THEN 500 WHEN 'PREMIUM' THEN 1500 ELSE -1 END
FROM plans p WHERE status = 'ACTIVE'
ON DUPLICATE KEY UPDATE limit_value = VALUES(limit_value);

INSERT INTO plan_limits (plan_id, limit_code, limit_value)
SELECT id, 'AI_QUERIES', CASE code WHEN 'BASIC' THEN 0 WHEN 'STANDARD' THEN 50 WHEN 'PREMIUM' THEN 150 ELSE -1 END
FROM plans p WHERE status = 'ACTIVE'
ON DUPLICATE KEY UPDATE limit_value = VALUES(limit_value);
