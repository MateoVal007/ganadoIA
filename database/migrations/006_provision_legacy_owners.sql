INSERT INTO organizations (owner_user_id, name, business_name, country, city, status)
SELECT u.id, CONCAT('Organización de ', u.first_name), CONCAT('Organización de ', u.first_name),
       COALESCE(u.country, 'Bolivia'), NULL, 'ACTIVE'
FROM users u
LEFT JOIN organizations o ON o.owner_user_id = u.id
WHERE u.deleted_at IS NULL AND u.status = 'ACTIVE' AND o.id IS NULL;

INSERT INTO ranches (organization_id, name, country, production_type, status)
SELECT o.id, 'Mi Rancho', o.country, 'Mixto', 'ACTIVE'
FROM organizations o
LEFT JOIN ranches r ON r.organization_id = o.id AND r.deleted_at IS NULL
WHERE o.status = 'ACTIVE' AND r.id IS NULL;

INSERT IGNORE INTO organization_users (organization_id, user_id, status, start_date)
SELECT o.id, o.owner_user_id, 'ACTIVE', CURRENT_DATE
FROM organizations o
WHERE o.status = 'ACTIVE';

INSERT IGNORE INTO user_ranches (organization_user_id, ranch_id)
SELECT ou.id, r.id
FROM organization_users ou
JOIN ranches r ON r.organization_id = ou.organization_id AND r.status = 'ACTIVE'
JOIN organizations o ON o.id = ou.organization_id AND o.owner_user_id = ou.user_id;

INSERT INTO subscriptions
  (organization_id, plan_id, billing_period, start_date, end_date, agreed_price, currency, auto_renew, status)
SELECT o.id, p.id, 'TRIAL', NOW(), DATE_ADD(NOW(), INTERVAL p.trial_days DAY),
       0, p.currency, 0, 'TRIAL'
FROM organizations o
JOIN plans p ON p.code = 'STANDARD' AND p.status = 'ACTIVE'
LEFT JOIN subscriptions s ON s.organization_id = o.id
WHERE o.status = 'ACTIVE' AND s.id IS NULL;
