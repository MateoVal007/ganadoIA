-- Cada cuenta opera en un solo país: los ranchos registrados en otro país pasan al país de la
-- cuenta, con una ubicación válida de ese país para que los formularios no queden inconsistentes.
UPDATE ranches r
JOIN organizations o ON o.id = r.organization_id
SET r.department = CASE o.country WHEN 'Bolivia' THEN 'Santa Cruz' ELSE NULL END,
    r.city = CASE o.country WHEN 'Bolivia' THEN 'Santa Cruz de la Sierra' ELSE NULL END,
    r.country = o.country
WHERE r.country <> o.country;

