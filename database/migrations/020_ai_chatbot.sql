-- Chatbot de consultas con IA.
-- Usa las tablas existentes chat_conversations, chat_messages y chat_escalations.
-- Solo agrega una tabla nueva con el resultado de la IA por mensaje: el tema de la pregunta
-- (para elegir al responsable) y si pudo responder con los datos del rancho.

CREATE TABLE IF NOT EXISTS chat_message_ai (
  message_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  topic VARCHAR(30) NOT NULL,
  can_answer TINYINT(1) NOT NULL,
  model VARCHAR(80) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chat_message_ai_message FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE CASCADE
);
