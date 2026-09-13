CREATE TABLE vaccine_catalog (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  is_active TINYINT(1) NOT NULL DEFAULT 1
);

INSERT IGNORE INTO vaccine_catalog (name) VALUES
('Fiebre aftosa'),('Brucelosis bovina'),('Carbunco sintomático'),('Rabia paresiante'),
('Clostridial polivalente'),('IBR — Rinotraqueítis infecciosa bovina'),
('DVB — Diarrea viral bovina'),('Leptospirosis bovina'),('Campylobacteriosis genital bovina'),
('Tricomoniasis bovina'),('Complejo respiratorio bovino'),('Pasteurelosis bovina'),
('Mannheimiosis bovina'),('Rotavirus, Coronavirus y E. coli'),('Anaplasmosis bovina'),
('Babesiosis bovina'),('Botulismo bovino'),('Mastitis por E. coli J5'),
('Queratoconjuntivitis infecciosa bovina'),('Neosporosis bovina');
