CREATE TABLE IF NOT EXISTS ranch_animal_sequences (
  ranch_id BIGINT UNSIGNED NOT NULL,
  last_number INT UNSIGNED NOT NULL,
  PRIMARY KEY (ranch_id),
  CONSTRAINT fk_animal_sequence_ranch FOREIGN KEY (ranch_id)
    REFERENCES ranches(id) ON DELETE CASCADE
) ENGINE=InnoDB;
