UPDATE animals SET animal_code = COALESCE(NULLIF(TRIM(name), ''), animal_code);
ALTER TABLE animals DROP COLUMN name;
