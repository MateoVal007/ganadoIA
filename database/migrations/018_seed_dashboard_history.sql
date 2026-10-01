SET @dashboard_owner := (SELECT id FROM users WHERE email = 'johnnysuarezabasto@gmail.com' LIMIT 1);
SET @dashboard_org := (SELECT id FROM organizations WHERE owner_user_id = @dashboard_owner ORDER BY id LIMIT 1);
SET @dashboard_ranch := (SELECT id FROM ranches WHERE organization_id = @dashboard_org AND name = 'Rancho Principal' ORDER BY id LIMIT 1);
SET @dashboard_animal := (SELECT id FROM animals WHERE ranch_id = @dashboard_ranch AND animal_status = 'ACTIVE' ORDER BY id LIMIT 1);
SET @dashboard_zone := (SELECT id FROM zones WHERE ranch_id = @dashboard_ranch AND status = 'ACTIVE' ORDER BY id LIMIT 1);

INSERT INTO financial_categories (organization_id, name, category_type)
SELECT @dashboard_org, seed.name, seed.kind
FROM (
  SELECT 'Ventas comerciales' name, 'INCOME' kind
  UNION ALL SELECT 'Operación del rancho', 'EXPENSE'
) seed
WHERE @dashboard_org IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM financial_categories category
    WHERE category.organization_id = @dashboard_org AND category.name = seed.name
  );

INSERT INTO financial_transactions
  (organization_id, ranch_id, category_id, transaction_type, amount, currency, transaction_date, description, registered_by)
SELECT @dashboard_org, @dashboard_ranch, category.id, seed.kind, seed.amount, 'BOB', seed.recorded_at,
       CONCAT('[GRÁFICA] ', seed.description), @dashboard_owner
FROM (
  SELECT 'INCOME' kind, 48500 amount, '2026-04-08 10:00:00' recorded_at, 'Ingresos de abril' description
  UNION ALL SELECT 'EXPENSE', 21400, '2026-04-19 10:00:00', 'Gastos de abril'
  UNION ALL SELECT 'INCOME', 52600, '2026-05-08 10:00:00', 'Ingresos de mayo'
  UNION ALL SELECT 'EXPENSE', 24800, '2026-05-19 10:00:00', 'Gastos de mayo'
  UNION ALL SELECT 'INCOME', 47200, '2026-06-08 10:00:00', 'Ingresos de junio'
  UNION ALL SELECT 'EXPENSE', 19600, '2026-06-19 10:00:00', 'Gastos de junio'
  UNION ALL SELECT 'INCOME', 61500, '2026-07-08 10:00:00', 'Ingresos de julio'
  UNION ALL SELECT 'EXPENSE', 27200, '2026-07-19 10:00:00', 'Gastos de julio'
  UNION ALL SELECT 'INCOME', 58400, '2026-08-08 10:00:00', 'Ingresos de agosto'
  UNION ALL SELECT 'EXPENSE', 23100, '2026-08-19 10:00:00', 'Gastos de agosto'
  UNION ALL SELECT 'INCOME', 67900, '2026-09-08 10:00:00', 'Ingresos de septiembre'
  UNION ALL SELECT 'EXPENSE', 25900, '2026-09-12 10:00:00', 'Gastos de septiembre'
) seed
JOIN financial_categories category
  ON category.organization_id = @dashboard_org
 AND category.name = IF(seed.kind = 'INCOME', 'Ventas comerciales', 'Operación del rancho')
WHERE @dashboard_ranch IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM financial_transactions transaction_record
    WHERE transaction_record.ranch_id = @dashboard_ranch
      AND transaction_record.description = CONCAT('[GRÁFICA] ', seed.description)
  );

INSERT INTO animal_weights (animal_id, weight_kg, weighing_date, method, observations, registered_by)
SELECT @dashboard_animal, seed.weight, seed.recorded_at, 'Báscula electrónica',
       CONCAT('[GRÁFICA] Control de ', seed.month_name), @dashboard_owner
FROM (
  SELECT 431 weight, '2026-04-10 08:00:00' recorded_at, 'abril' month_name
  UNION ALL SELECT 438, '2026-05-10 08:00:00', 'mayo'
  UNION ALL SELECT 446, '2026-06-10 08:00:00', 'junio'
  UNION ALL SELECT 452, '2026-07-10 08:00:00', 'julio'
  UNION ALL SELECT 461, '2026-08-10 08:00:00', 'agosto'
  UNION ALL SELECT 470, '2026-09-10 08:00:00', 'septiembre'
) seed
WHERE @dashboard_animal IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM animal_weights weight_record
    WHERE weight_record.animal_id = @dashboard_animal
      AND weight_record.observations = CONCAT('[GRÁFICA] Control de ', seed.month_name)
  );

INSERT INTO vaccines
  (organization_id, name, description, recommended_dose, dose_unit, application_route, recommended_frequency_days)
SELECT @dashboard_org, 'Control sanitario periódico', 'Vacuna de demostración para estadísticas', 5, 'ml', 'Intramuscular', 30
WHERE @dashboard_org IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM vaccines WHERE organization_id = @dashboard_org AND name = 'Control sanitario periódico');
SET @dashboard_vaccine := (SELECT id FROM vaccines WHERE organization_id = @dashboard_org AND name = 'Control sanitario periódico' LIMIT 1);

INSERT INTO vaccinations
  (animal_id, vaccine_id, application_date, dose, dose_unit, application_route, veterinarian_id, observations)
SELECT @dashboard_animal, @dashboard_vaccine, seed.recorded_at, 5, 'ml', 'Intramuscular', @dashboard_owner,
       CONCAT('[GRÁFICA] Vacunación de ', seed.month_name)
FROM (
  SELECT '2026-04-14 09:00:00' recorded_at, 'abril' month_name
  UNION ALL SELECT '2026-05-14 09:00:00', 'mayo'
  UNION ALL SELECT '2026-06-14 09:00:00', 'junio'
  UNION ALL SELECT '2026-07-14 09:00:00', 'julio'
  UNION ALL SELECT '2026-08-14 09:00:00', 'agosto'
  UNION ALL SELECT '2026-09-11 09:00:00', 'septiembre'
) seed
WHERE @dashboard_animal IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM vaccinations vaccination
    WHERE vaccination.animal_id = @dashboard_animal
      AND vaccination.observations = CONCAT('[GRÁFICA] Vacunación de ', seed.month_name)
  );

INSERT INTO treatments
  (animal_id, name, description, start_date, expected_end_date, treatment_status, veterinarian_id, observations)
SELECT @dashboard_animal, CONCAT('Control preventivo de ', seed.month_name),
       'Seguimiento veterinario periódico', seed.start_date, DATE_ADD(seed.start_date, INTERVAL 3 DAY),
       'COMPLETED', @dashboard_owner, CONCAT('[GRÁFICA] Tratamiento de ', seed.month_name)
FROM (
  SELECT '2026-04-20' start_date, 'abril' month_name
  UNION ALL SELECT '2026-05-20', 'mayo'
  UNION ALL SELECT '2026-06-20', 'junio'
  UNION ALL SELECT '2026-07-20', 'julio'
  UNION ALL SELECT '2026-08-20', 'agosto'
  UNION ALL SELECT '2026-09-09', 'septiembre'
) seed
WHERE @dashboard_animal IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM treatments treatment
    WHERE treatment.animal_id = @dashboard_animal
      AND treatment.observations = CONCAT('[GRÁFICA] Tratamiento de ', seed.month_name)
  );

INSERT INTO feeding_plans
  (organization_id, name, description, objective, start_date, end_date, status, created_by)
SELECT @dashboard_org, CONCAT('Plan mensual ', seed.month_name), '[GRÁFICA] Plan para estadísticas',
       'FATTENING', seed.start_date, LAST_DAY(seed.start_date), 'COMPLETED', @dashboard_owner
FROM (
  SELECT '2026-04-01' start_date, 'abril' month_name
  UNION ALL SELECT '2026-05-01', 'mayo'
  UNION ALL SELECT '2026-06-01', 'junio'
  UNION ALL SELECT '2026-07-01', 'julio'
  UNION ALL SELECT '2026-08-01', 'agosto'
  UNION ALL SELECT '2026-09-01', 'septiembre'
) seed
WHERE @dashboard_org IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM feeding_plans plan
    WHERE plan.organization_id = @dashboard_org AND plan.name = CONCAT('Plan mensual ', seed.month_name)
  );

INSERT INTO feeding_assignments (feeding_plan_id, zone_id, ranch_id, start_date, end_date, status)
SELECT plan.id, @dashboard_zone, @dashboard_ranch, plan.start_date, plan.end_date, 'COMPLETED'
FROM feeding_plans plan
WHERE plan.organization_id = @dashboard_org AND plan.description = '[GRÁFICA] Plan para estadísticas'
  AND NOT EXISTS (SELECT 1 FROM feeding_assignments assignment WHERE assignment.feeding_plan_id = plan.id AND assignment.ranch_id = @dashboard_ranch);

INSERT INTO animal_movements
  (animal_id, origin_ranch_id, origin_zone_id, destination_ranch_id, destination_zone_id, movement_type, movement_date, reason, observations, registered_by)
SELECT @dashboard_animal, @dashboard_ranch, @dashboard_zone, @dashboard_ranch, @dashboard_zone,
       'PASTURE', seed.recorded_at, 'Rotación programada', CONCAT('[GRÁFICA] Movimiento de ', seed.month_name), @dashboard_owner
FROM (
  SELECT '2026-04-25 07:30:00' recorded_at, 'abril' month_name
  UNION ALL SELECT '2026-05-25 07:30:00', 'mayo'
  UNION ALL SELECT '2026-06-25 07:30:00', 'junio'
  UNION ALL SELECT '2026-07-25 07:30:00', 'julio'
  UNION ALL SELECT '2026-08-25 07:30:00', 'agosto'
  UNION ALL SELECT '2026-09-12 07:30:00', 'septiembre'
) seed
WHERE @dashboard_animal IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM animal_movements movement
    WHERE movement.animal_id = @dashboard_animal
      AND movement.observations = CONCAT('[GRÁFICA] Movimiento de ', seed.month_name)
  );

INSERT INTO inventory_items
  (organization_id, item_code, name, category, unit, minimum_stock, unit_cost, description, created_by)
SELECT @dashboard_org, 'EST-GRAF-01', 'Suplemento mineral', 'FOOD', 'kg', 150, 8.50,
       '[GRÁFICA] Existencia complementaria', @dashboard_owner
WHERE @dashboard_org IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM inventory_items WHERE organization_id = @dashboard_org AND item_code = 'EST-GRAF-01');
SET @dashboard_item := (SELECT id FROM inventory_items WHERE organization_id = @dashboard_org AND item_code = 'EST-GRAF-01' LIMIT 1);
SET @dashboard_warehouse := (SELECT id FROM warehouses WHERE ranch_id = @dashboard_ranch AND is_active = 1 ORDER BY id LIMIT 1);
INSERT INTO inventory_batches (warehouse_id, inventory_item_id, batch_number, expiration_date, quantity, unit_cost, received_at)
SELECT @dashboard_warehouse, @dashboard_item, 'GRAF-2026-01', '2027-09-30', 680, 8.50, '2026-09-05 10:00:00'
WHERE @dashboard_warehouse IS NOT NULL AND @dashboard_item IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM inventory_batches WHERE warehouse_id = @dashboard_warehouse AND batch_number = 'GRAF-2026-01');

INSERT INTO notifications (user_id, organization_id, title, body, notification_type, is_read, created_at)
SELECT @dashboard_owner, @dashboard_org, 'Resumen estadístico disponible',
       'Ya puedes consultar la evolución de los últimos seis meses.', 'REPORT', 0, '2026-09-13 12:00:00'
WHERE @dashboard_owner IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = @dashboard_owner AND title = 'Resumen estadístico disponible');
