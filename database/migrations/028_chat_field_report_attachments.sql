-- Reportes de campo (con su foto) que acompañan una respuesta del asistente IA.
ALTER TABLE chat_message_ai ADD COLUMN field_report_ids JSON NULL;
