UPDATE plan_limits pl
JOIN plans p ON p.id = pl.plan_id
SET pl.limit_value = 20
WHERE p.code = 'PLATINUM' AND pl.limit_code = 'MEMBERS';

INSERT INTO plan_limits (plan_id, limit_code, limit_value)
SELECT id, 'AI_QUERIES',
  CASE code
    WHEN 'BASIC' THEN 20
    WHEN 'STANDARD' THEN 75
    WHEN 'PREMIUM' THEN 250
    ELSE -1
  END
FROM plans
WHERE status = 'ACTIVE'
ON DUPLICATE KEY UPDATE limit_value = VALUES(limit_value);
