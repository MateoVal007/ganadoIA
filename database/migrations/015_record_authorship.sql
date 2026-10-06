ALTER TABLE animals ADD COLUMN created_by BIGINT UNSIGNED NULL AFTER estimated_value;
ALTER TABLE animals ADD CONSTRAINT fk_animals_created_by FOREIGN KEY (created_by) REFERENCES users(id);
ALTER TABLE inventory_items ADD COLUMN created_by BIGINT UNSIGNED NULL AFTER description;
ALTER TABLE inventory_items ADD CONSTRAINT fk_inventory_created_by FOREIGN KEY (created_by) REFERENCES users(id);
ALTER TABLE zones ADD COLUMN created_by BIGINT UNSIGNED NULL AFTER description;
ALTER TABLE zones ADD CONSTRAINT fk_zones_created_by FOREIGN KEY (created_by) REFERENCES users(id);
