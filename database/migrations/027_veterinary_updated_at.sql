SET @vaccinations_updated_at_sql = IF(
  EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'vaccinations' AND column_name = 'updated_at'
  ),
  'SELECT 1',
  'ALTER TABLE vaccinations ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'
);
PREPARE vaccinations_updated_at_stmt FROM @vaccinations_updated_at_sql;
EXECUTE vaccinations_updated_at_stmt;
DEALLOCATE PREPARE vaccinations_updated_at_stmt;

SET @treatments_updated_at_sql = IF(
  EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'treatments' AND column_name = 'updated_at'
  ),
  'SELECT 1',
  'ALTER TABLE treatments ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'
);
PREPARE treatments_updated_at_stmt FROM @treatments_updated_at_sql;
EXECUTE treatments_updated_at_stmt;
DEALLOCATE PREPARE treatments_updated_at_stmt;
