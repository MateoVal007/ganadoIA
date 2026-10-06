ALTER TABLE vaccinations
  ADD COLUMN completion_status ENUM('PENDING','COMPLETED') NOT NULL DEFAULT 'PENDING' AFTER observations,
  ADD COLUMN completed_at DATETIME NULL AFTER completion_status,
  ADD INDEX idx_vaccination_completion (completion_status, next_dose_date);

CREATE TABLE ranch_chat_conversations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ranch_id BIGINT UNSIGNED NOT NULL,
  user_one_id BIGINT UNSIGNED NOT NULL,
  user_two_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ranch_chat_pair (ranch_id, user_one_id, user_two_id),
  KEY idx_ranch_chat_user_one (user_one_id, updated_at),
  KEY idx_ranch_chat_user_two (user_two_id, updated_at),
  CONSTRAINT fk_ranch_chat_ranch FOREIGN KEY (ranch_id) REFERENCES ranches(id) ON DELETE CASCADE,
  CONSTRAINT fk_ranch_chat_user_one FOREIGN KEY (user_one_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ranch_chat_user_two FOREIGN KEY (user_two_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_ranch_chat_distinct_users CHECK (user_one_id < user_two_id)
);

CREATE TABLE ranch_chat_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  sender_user_id BIGINT UNSIGNED NOT NULL,
  message_text VARCHAR(2000) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ranch_chat_message_conversation (conversation_id, id),
  KEY idx_ranch_chat_message_sender (sender_user_id),
  CONSTRAINT fk_ranch_chat_message_conversation FOREIGN KEY (conversation_id)
    REFERENCES ranch_chat_conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_ranch_chat_message_sender FOREIGN KEY (sender_user_id)
    REFERENCES users(id) ON DELETE CASCADE
);
