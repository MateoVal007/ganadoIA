UPDATE animals SET animal_code = TRIM(name) WHERE CHAR_LENGTH(TRIM(name)) > 0;
ALTER TABLE animals DROP COLUMN name;
