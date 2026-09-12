INSERT INTO animals (
  organization_id,
  ranch_id,
  current_zone_id,
  breed_id,
  animal_code,
  ear_tag,
  name,
  sex,
  birth_date,
  color,
  acquisition_date,
  acquisition_type,
  estimated_value,
  health_status,
  animal_status,
  observations
)
SELECT
  r.organization_id,
  r.id,
  (SELECT z.id FROM zones z WHERE z.ranch_id = r.id AND z.status = 'ACTIVE' ORDER BY z.id LIMIT 1),
  b.id,
  CONCAT('SEED50-R', r.id, '-', LPAD(sequence.number, 2, '0')),
  CONCAT('R', r.id, '-', LPAD(sequence.number, 3, '0')),
  CONCAT('Vaca ', LPAD(sequence.number, 2, '0')),
  'FEMALE',
  DATE_SUB(CURRENT_DATE, INTERVAL (24 + MOD(sequence.number * 7, 60)) MONTH),
  CASE MOD(sequence.number, 5)
    WHEN 0 THEN 'Negro'
    WHEN 1 THEN 'Colorado'
    WHEN 2 THEN 'Blanco y negro'
    WHEN 3 THEN 'Café'
    ELSE 'Blanco'
  END,
  DATE_SUB(CURRENT_DATE, INTERVAL MOD(sequence.number * 11, 720) DAY),
  CASE WHEN MOD(sequence.number, 3) = 0 THEN 'BIRTH' ELSE 'PURCHASE' END,
  650 + (sequence.number * 18),
  CASE
    WHEN MOD(sequence.number, 17) = 0 THEN 'OBSERVATION'
    WHEN MOD(sequence.number, 23) = 0 THEN 'IN_TREATMENT'
    ELSE 'HEALTHY'
  END,
  'ACTIVE',
  'Registro de prueba generado por la migración 014.'
FROM ranches r
CROSS JOIN (
  SELECT tens.value * 10 + units.value + 1 AS number
  FROM (
    SELECT 0 value UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
  ) tens
  CROSS JOIN (
    SELECT 0 value UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
    UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9
  ) units
) sequence
JOIN breeds b ON b.name = CASE MOD(sequence.number, 8)
  WHEN 0 THEN 'Aberdeen Angus'
  WHEN 1 THEN 'Brahman'
  WHEN 2 THEN 'Charolais'
  WHEN 3 THEN 'Hereford'
  WHEN 4 THEN 'Holstein'
  WHEN 5 THEN 'Jersey'
  WHEN 6 THEN 'Nelore'
  ELSE 'Simmental'
END
WHERE r.status = 'ACTIVE'
  AND r.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM animals existing
    WHERE existing.ranch_id = r.id
      AND existing.animal_code = CONCAT('SEED50-R', r.id, '-', LPAD(sequence.number, 2, '0'))
  );

INSERT INTO animal_weights (
  animal_id,
  weight_kg,
  weighing_date,
  method,
  observations,
  registered_by,
  sync_status
)
SELECT
  a.id,
  280 + MOD(a.id * 13, 260),
  DATE_SUB(NOW(), INTERVAL MOD(a.id, 30) DAY),
  'Báscula ganadera',
  'Pesaje inicial de datos de prueba.',
  o.owner_user_id,
  'SYNCED'
FROM animals a
JOIN ranches r ON r.id = a.ranch_id
JOIN organizations o ON o.id = r.organization_id
WHERE a.animal_code LIKE CONCAT('SEED50-R', r.id, '-%')
  AND NOT EXISTS (SELECT 1 FROM animal_weights aw WHERE aw.animal_id = a.id);
