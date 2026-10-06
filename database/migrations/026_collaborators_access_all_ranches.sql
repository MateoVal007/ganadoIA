INSERT IGNORE INTO user_ranches (organization_user_id, ranch_id)
SELECT ou.id, r.id
FROM organization_users ou
JOIN ranches r ON r.organization_id = ou.organization_id
WHERE ou.status = 'ACTIVE'
  AND r.status = 'ACTIVE'
  AND r.deleted_at IS NULL;
