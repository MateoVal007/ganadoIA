-- GanadoIA | Carga inicial de catálogos
-- Ejecutar después de schema.sql en la misma base.
SET NAMES utf8mb4;
START TRANSACTION;

-- Catálogo de razas bovinas
INSERT IGNORE INTO breeds (name, description, is_active) VALUES
('Aberdeen Angus', 'Raza bovina de carne', 1), ('Afrikander', 'Carne y clima cálido', 1),
('Ayrshire', 'Raza lechera', 1), ('Beefmaster', 'Raza de carne', 1),
('Belgian Blue', 'Raza de carne', 1), ('Bonsmara', 'Raza de carne', 1),
('Braford', 'Cruce Brahman y Hereford', 1), ('Brahman', 'Cebú tropical', 1),
('Brangus', 'Cruce Brahman y Angus', 1), ('Brown Swiss (Pardo Suizo)', 'Doble propósito', 1),
('Charolais', 'Raza de carne', 1), ('Chianina', 'Raza de carne', 1),
('Criollo Argentino', 'Raza criolla argentina', 1), ('Criollo Boliviano', 'Raza criolla boliviana', 1),
('Criollo Mexicano', 'Raza criolla mexicana', 1), ('Devon', 'Raza de carne', 1),
('Dexter', 'Doble propósito', 1), ('Fleckvieh', 'Doble propósito', 1),
('Gelbvieh', 'Raza de carne', 1), ('Girolando', 'Cruce Gyr y Holstein', 1),
('Gyr', 'Cebú lechero', 1), ('Guernsey', 'Raza lechera', 1),
('Hereford', 'Raza de carne', 1), ('Holando Argentino', 'Raza lechera', 1),
('Holstein', 'Raza lechera', 1), ('Indubrasil', 'Cebú de doble propósito', 1),
('Jersey', 'Raza lechera', 1), ('Limousin', 'Raza de carne', 1),
('Marchigiana', 'Raza de carne', 1), ('Montbéliarde', 'Raza lechera', 1),
('Nelore', 'Cebú de carne', 1), ('Normando', 'Doble propósito', 1),
('Piamontesa', 'Raza de carne', 1), ('Red Angus', 'Variedad roja de Angus', 1),
('Romagnola', 'Raza de carne', 1), ('Salers', 'Doble propósito', 1),
('Santa Gertrudis', 'Carne y clima tropical', 1), ('Senepol', 'Carne y clima cálido', 1),
('Shorthorn', 'Doble propósito', 1), ('Simbrah', 'Cruce Simmental y Brahman', 1),
('Simmental', 'Doble propósito', 1), ('Suiz-Bu', 'Raza desarrollada en Bolivia', 1),
('Tabapuã', 'Cebú de carne', 1), ('Tuli', 'Carne y clima cálido', 1),
('Wagyu', 'Raza de carne', 1), ('Cebú comercial', 'Cebú sin raza definida', 1),
('Cruce mestizo', 'Producto de cruzamientos', 1), ('Otra', 'Otra raza o cruce', 1);

-- Catálogo veterinario de vacunas
INSERT IGNORE INTO vaccine_catalog (name) VALUES
('Fiebre aftosa'),('Brucelosis bovina'),('Carbunco sintomático'),('Rabia paresiante'),
('Clostridial polivalente'),('IBR — Rinotraqueítis infecciosa bovina'),
('DVB — Diarrea viral bovina'),('Leptospirosis bovina'),('Campylobacteriosis genital bovina'),
('Tricomoniasis bovina'),('Complejo respiratorio bovino'),('Pasteurelosis bovina'),
('Mannheimiosis bovina'),('Rotavirus, Coronavirus y E. coli'),('Anaplasmosis bovina'),
('Babesiosis bovina'),('Botulismo bovino'),('Mastitis por E. coli J5'),
('Queratoconjuntivitis infecciosa bovina'),('Neosporosis bovina');

COMMIT;
