INSERT INTO roles (organization_id, name, description, role_type, color, icon, is_active)
SELECT NULL, 'Co-Propietario', 'Acceso equivalente al propietario excepto invitaciones y asignación de roles', 'SYSTEM', '#176a42', 'users', 1
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Co-Propietario' AND organization_id IS NULL);

ALTER TABLE invitations
  ADD COLUMN ranch_id BIGINT UNSIGNED NULL AFTER organization_id,
  ADD COLUMN requested_role_id BIGINT UNSIGNED NULL AFTER invited_by,
  ADD CONSTRAINT fk_invitations_ranch FOREIGN KEY (ranch_id) REFERENCES ranches(id),
  ADD CONSTRAINT fk_invitations_requested_role FOREIGN KEY (requested_role_id) REFERENCES roles(id);

INSERT IGNORE INTO user_roles (organization_user_id, role_id)
SELECT ou.id, r.id
FROM organization_users ou
JOIN organizations o ON o.id = ou.organization_id AND o.owner_user_id = ou.user_id
JOIN roles r ON r.name = 'Propietario' AND r.organization_id IS NULL;
