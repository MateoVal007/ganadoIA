-- Sesiones cerradas con "Cerrar sesión": su token deja de servir aunque no haya expirado.
-- Se guarda solo la huella SHA-256 del token, nunca el token. Las filas vencidas se limpian solas.
CREATE TABLE IF NOT EXISTS revoked_sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_hash),
  KEY idx_revoked_sessions_expires (expires_at)
) ENGINE=InnoDB;
