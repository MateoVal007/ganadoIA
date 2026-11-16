-- Revocación de sesiones al cambiar la contraseña.
-- password_changed_at: las sesiones emitidas antes de esta fecha dejan de ser válidas.
-- session_keep_hash: huella (SHA-256) de la sesión desde la que se cambió la contraseña,
-- que sigue activa para no sacar al usuario del dispositivo que está usando.
SET @password_changed_at_sql = IF(
  EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'password_changed_at'
  ),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN password_changed_at DATETIME NULL'
);
PREPARE password_changed_at_stmt FROM @password_changed_at_sql;
EXECUTE password_changed_at_stmt;
DEALLOCATE PREPARE password_changed_at_stmt;

SET @session_keep_hash_sql = IF(
  EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'session_keep_hash'
  ),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN session_keep_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL'
);
PREPARE session_keep_hash_stmt FROM @session_keep_hash_sql;
EXECUTE session_keep_hash_stmt;
DEALLOCATE PREPARE session_keep_hash_stmt;
