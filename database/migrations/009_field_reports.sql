CREATE TABLE field_reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  organization_id BIGINT UNSIGNED NOT NULL,
  ranch_id BIGINT UNSIGNED NOT NULL,
  submitted_by BIGINT UNSIGNED NOT NULL,
  description TEXT NOT NULL,
  image_data LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_field_reports_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_field_reports_ranch FOREIGN KEY (ranch_id) REFERENCES ranches(id),
  CONSTRAINT fk_field_reports_user FOREIGN KEY (submitted_by) REFERENCES users(id),
  INDEX idx_field_reports_ranch_date (ranch_id, created_at)
);
