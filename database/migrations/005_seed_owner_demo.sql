SET @demo_user := (SELECT id FROM users WHERE status = 'ACTIVE' ORDER BY id LIMIT 1);

INSERT INTO organizations (owner_user_id, name, business_name, country, city, status)
SELECT @demo_user, 'Ganadería Demo', 'Ganadería Demo', COALESCE(country, 'Bolivia'), 'Santa Cruz', 'ACTIVE'
FROM users WHERE id = @demo_user
  AND NOT EXISTS (SELECT 1 FROM organizations WHERE owner_user_id = @demo_user);
SET @demo_org := (SELECT id FROM organizations WHERE owner_user_id = @demo_user ORDER BY id LIMIT 1);

INSERT INTO ranches (organization_id, name, country, department, city, surface_hectares, production_type, status)
SELECT @demo_org, 'Rancho Principal', o.country, 'Santa Cruz', 'Santa Cruz de la Sierra', 850, 'Engorde', 'ACTIVE'
FROM organizations o WHERE o.id = @demo_org
  AND NOT EXISTS (SELECT 1 FROM ranches WHERE organization_id = @demo_org);
SET @demo_ranch := (SELECT id FROM ranches WHERE organization_id = @demo_org ORDER BY id LIMIT 1);

INSERT INTO organization_users (organization_id, user_id, status, start_date)
SELECT @demo_org, @demo_user, 'ACTIVE', CURRENT_DATE
WHERE @demo_org IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM organization_users WHERE organization_id = @demo_org AND user_id = @demo_user
);
SET @demo_org_user := (SELECT id FROM organization_users WHERE organization_id = @demo_org AND user_id = @demo_user LIMIT 1);
INSERT IGNORE INTO user_ranches (organization_user_id, ranch_id) VALUES (@demo_org_user, @demo_ranch);
INSERT IGNORE INTO user_roles (organization_user_id, role_id)
SELECT @demo_org_user, id FROM roles WHERE name IN ('Propietario de rancho', 'RANCH_OWNER', 'Propietario') ORDER BY id LIMIT 1;

INSERT INTO zones (ranch_id, name, zone_type, capacity, status)
SELECT @demo_ranch, seed.name, seed.zone_type, seed.capacity, 'ACTIVE'
FROM (
  SELECT 'Potrero Norte' name, 'GRAZING' zone_type, 80 capacity UNION ALL
  SELECT 'Corral de Engorde A', 'CORRAL', 60 UNION ALL
  SELECT 'Zona Veterinaria', 'VETERINARY', 20 UNION ALL
  SELECT 'Potrero Sur', 'GRAZING', 90 UNION ALL
  SELECT 'Corral de Aislamiento', 'ISOLATION', 15 UNION ALL
  SELECT 'Comedero Central', 'FEEDING', 100
) seed
WHERE @demo_ranch IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM zones z WHERE z.ranch_id = @demo_ranch AND z.name = seed.name
);

INSERT INTO animals (organization_id, ranch_id, current_zone_id, breed_id, animal_code, ear_tag, name, sex, birth_date, estimated_value, health_status, animal_status)
SELECT @demo_org, @demo_ranch, z.id, b.id, seed.code, seed.code, seed.animal_name, seed.sex,
       seed.birth_date, seed.value_amount, seed.health_status, 'ACTIVE'
FROM (
  SELECT '0001' code, 'Bruno' animal_name, 'MALE' sex, '2022-03-15' birth_date, 28500 value_amount, 'HEALTHY' health_status, 'Angus' breed, 'Corral de Engorde A' zone_name UNION ALL
  SELECT '0002', 'Luna', 'FEMALE', '2021-07-10', 22000, 'HEALTHY', 'Brahman', 'Potrero Norte' UNION ALL
  SELECT '0003', 'Toro', 'MALE', '2023-01-20', 18500, 'HEALTHY', 'Criollo', 'Potrero Norte' UNION ALL
  SELECT '0004', 'Mora', 'FEMALE', '2020-11-05', 25000, 'IN_TREATMENT', 'Angus', 'Zona Veterinaria' UNION ALL
  SELECT '0005', 'Rayo', 'MALE', '2022-08-01', 30000, 'HEALTHY', 'Nelore', 'Corral de Engorde A' UNION ALL
  SELECT '0006', 'Estrella', 'FEMALE', '2021-05-12', 23500, 'OBSERVATION', 'Pardo Suizo', 'Potrero Sur'
) seed
JOIN breeds b ON b.name = seed.breed
JOIN zones z ON z.ranch_id = @demo_ranch AND z.name = seed.zone_name
WHERE NOT EXISTS (SELECT 1 FROM animals a WHERE a.organization_id = @demo_org AND a.animal_code = seed.code);

INSERT INTO animal_weights (animal_id, weight_kg, weighing_date, method, registered_by)
SELECT a.id, seed.weight_kg, seed.weighing_date, 'Báscula electrónica', @demo_user
FROM (
  SELECT '0001' code, 485 weight_kg, NOW() weighing_date UNION ALL
  SELECT '0002', 380, DATE_SUB(NOW(), INTERVAL 1 DAY) UNION ALL
  SELECT '0003', 310, DATE_SUB(NOW(), INTERVAL 2 DAY) UNION ALL
  SELECT '0004', 420, DATE_SUB(NOW(), INTERVAL 3 DAY) UNION ALL
  SELECT '0005', 512, DATE_SUB(NOW(), INTERVAL 4 DAY) UNION ALL
  SELECT '0006', 395, DATE_SUB(NOW(), INTERVAL 5 DAY)
) seed JOIN animals a ON a.organization_id = @demo_org AND a.animal_code = seed.code
WHERE NOT EXISTS (SELECT 1 FROM animal_weights aw WHERE aw.animal_id = a.id);

INSERT INTO animal_movements (animal_id, origin_ranch_id, origin_zone_id, destination_ranch_id, destination_zone_id, movement_type, movement_date, reason, registered_by)
SELECT a.id, @demo_ranch, zo.id, @demo_ranch, zd.id, 'VETERINARY', DATE_SUB(NOW(), INTERVAL 2 DAY), 'Tratamiento médico', @demo_user
FROM animals a JOIN zones zo ON zo.ranch_id=@demo_ranch AND zo.name='Potrero Norte'
JOIN zones zd ON zd.ranch_id=@demo_ranch AND zd.name='Zona Veterinaria'
WHERE a.organization_id=@demo_org AND a.animal_code='0004'
AND NOT EXISTS (SELECT 1 FROM animal_movements WHERE animal_id=a.id);

INSERT INTO vaccines (organization_id, name, description, recommended_dose, dose_unit, application_route, recommended_frequency_days)
SELECT @demo_org, seed.name, seed.description, 5, 'ml', 'Intramuscular', 180 FROM (
  SELECT 'Fiebre Aftosa' name, 'Prevención de fiebre aftosa' description UNION ALL
  SELECT 'Brucelosis', 'Prevención de brucelosis bovina'
) seed WHERE NOT EXISTS (SELECT 1 FROM vaccines v WHERE v.organization_id=@demo_org AND v.name=seed.name);

INSERT INTO vaccinations (animal_id, vaccine_id, application_date, dose, dose_unit, next_dose_date, application_route, veterinarian_id)
SELECT a.id, v.id, DATE_SUB(NOW(), INTERVAL 170 DAY), 5, 'ml', DATE_ADD(CURRENT_DATE, INTERVAL 10 DAY), 'Intramuscular', @demo_user
FROM animals a JOIN vaccines v ON v.organization_id=@demo_org AND v.name='Fiebre Aftosa'
WHERE a.organization_id=@demo_org AND a.animal_code='0004'
AND NOT EXISTS (SELECT 1 FROM vaccinations va WHERE va.animal_id=a.id AND va.vaccine_id=v.id);

INSERT INTO treatments (animal_id, name, description, start_date, expected_end_date, treatment_status, veterinarian_id)
SELECT a.id, 'Tratamiento de mastitis', 'Seguimiento y medicación', DATE_SUB(CURRENT_DATE, INTERVAL 2 DAY), DATE_ADD(CURRENT_DATE, INTERVAL 5 DAY), 'ACTIVE', @demo_user
FROM animals a WHERE a.organization_id=@demo_org AND a.animal_code='0004'
AND NOT EXISTS (SELECT 1 FROM treatments t WHERE t.animal_id=a.id AND t.treatment_status='ACTIVE');

INSERT INTO warehouses (ranch_id, name, description)
SELECT @demo_ranch, 'Almacén principal', 'Insumos del rancho' WHERE NOT EXISTS (SELECT 1 FROM warehouses WHERE ranch_id=@demo_ranch);
SET @demo_warehouse := (SELECT id FROM warehouses WHERE ranch_id=@demo_ranch ORDER BY id LIMIT 1);
INSERT INTO inventory_items (organization_id, item_code, name, category, unit, minimum_stock, unit_cost)
SELECT @demo_org, seed.code, seed.name, seed.category, seed.unit, seed.minimum_stock, seed.cost FROM (
  SELECT 'ALI-001' code, 'Maíz molido' name, 'FOOD' category, 'kg' unit, 1000 minimum_stock, 4.50 cost UNION ALL
  SELECT 'ALI-002', 'Sorgo forrajero', 'FOOD', 'kg', 800, 3.80 UNION ALL
  SELECT 'ALI-003', 'Pasta de soya', 'FOOD', 'kg', 400, 12.00 UNION ALL
  SELECT 'MED-001', 'Oxitetraciclina 20%', 'MEDICATION', 'ml', 500, 0.85
) seed WHERE NOT EXISTS (SELECT 1 FROM inventory_items i WHERE i.organization_id=@demo_org AND i.item_code=seed.code);
INSERT INTO inventory_batches (warehouse_id, inventory_item_id, batch_number, quantity, unit_cost)
SELECT @demo_warehouse, i.id, CONCAT('DEMO-', i.item_code),
  CASE i.item_code WHEN 'ALI-001' THEN 4800 WHEN 'ALI-002' THEN 2200 WHEN 'ALI-003' THEN 380 ELSE 850 END, i.unit_cost
FROM inventory_items i WHERE i.organization_id=@demo_org
AND NOT EXISTS (SELECT 1 FROM inventory_batches b WHERE b.warehouse_id=@demo_warehouse AND b.inventory_item_id=i.id);

INSERT INTO financial_categories (organization_id, name, category_type)
SELECT @demo_org, seed.name, seed.kind FROM (
 SELECT 'Venta de ganado' name, 'INCOME' kind UNION ALL SELECT 'Alimentación', 'EXPENSE' UNION ALL SELECT 'Veterinaria', 'EXPENSE'
) seed WHERE NOT EXISTS (SELECT 1 FROM financial_categories c WHERE c.organization_id=@demo_org AND c.name=seed.name);
INSERT INTO financial_transactions (organization_id, ranch_id, category_id, transaction_type, amount, currency, transaction_date, description, registered_by)
SELECT @demo_org,@demo_ranch,c.id,c.category_type,seed.amount,'BOB',seed.tx_date,seed.description,@demo_user FROM (
 SELECT 'Venta de ganado' category, 240000 amount, DATE_SUB(NOW(), INTERVAL 8 DAY) tx_date, 'Venta del lote de engorde' description UNION ALL
 SELECT 'Alimentación', 9000, DATE_SUB(NOW(), INTERVAL 5 DAY), 'Compra mensual de alimento' UNION ALL
 SELECT 'Veterinaria', 3450, DATE_SUB(NOW(), INTERVAL 2 DAY), 'Vacunas y medicamentos'
) seed JOIN financial_categories c ON c.organization_id=@demo_org AND c.name=seed.category
WHERE NOT EXISTS (SELECT 1 FROM financial_transactions WHERE organization_id=@demo_org);

INSERT INTO subscriptions (organization_id, plan_id, billing_period, start_date, end_date, agreed_price, currency, auto_renew, status)
SELECT @demo_org,p.id,'TRIAL',NOW(),DATE_ADD(NOW(), INTERVAL p.trial_days DAY),0,p.currency,0,'TRIAL'
FROM plans p WHERE p.code='STANDARD' AND NOT EXISTS (SELECT 1 FROM subscriptions WHERE organization_id=@demo_org);

INSERT INTO notifications (user_id, organization_id, title, body, notification_type, is_read)
SELECT @demo_user,@demo_org,seed.title,seed.body,seed.kind,0 FROM (
 SELECT 'Vacuna próxima' title, 'Fiebre Aftosa programada para el Animal 0004' body, 'VACCINE' kind UNION ALL
 SELECT 'Inventario bajo', 'Pasta de soya por debajo del stock mínimo', 'INVENTORY' UNION ALL
 SELECT 'Tratamiento activo', 'Animal 0004 requiere revisión de evolución', 'TREATMENT' UNION ALL
 SELECT 'Prueba gratuita', 'Tu periodo de prueba vence pronto', 'SUBSCRIPTION'
) seed WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id=@demo_user AND organization_id=@demo_org);
