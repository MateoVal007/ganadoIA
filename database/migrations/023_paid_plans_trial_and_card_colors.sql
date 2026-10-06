-- Todos los planes son de pago: se prueban gratis durante 20 días y luego deben pagarse.
UPDATE plans SET monthly_price=5.00,annual_price=50.00 WHERE code='BASIC';
UPDATE plans SET trial_days=20 WHERE status='ACTIVE';

-- Las suscripciones gratuitas de Básico pasan a ser una prueba de 20 días desde hoy.
UPDATE subscriptions
SET billing_period='TRIAL',status='TRIAL',start_date=NOW(),end_date=DATE_ADD(NOW(),INTERVAL 20 DAY),
    next_billing_date=NULL,agreed_price=0
WHERE billing_period='FREE' AND status='ACTIVE';
UPDATE subscriptions SET billing_period='TRIAL' WHERE billing_period='FREE';
ALTER TABLE subscriptions MODIFY billing_period ENUM('MONTHLY','ANNUAL','TRIAL') NOT NULL;

-- Apariencia de la tarjeta del plan, elegida por el administrador.
ALTER TABLE plans
  ADD COLUMN card_color CHAR(7) NULL AFTER is_recommended,
  ADD COLUMN card_metallic TINYINT(1) NOT NULL DEFAULT 0 AFTER card_color;
UPDATE plans SET card_color='#194b37',card_metallic=0 WHERE code='BASIC';
UPDATE plans SET card_color='#1a8a56',card_metallic=0 WHERE code='STANDARD';
UPDATE plans SET card_color='#b98520',card_metallic=1 WHERE code='PREMIUM';
UPDATE plans SET card_color='#a9b3ba',card_metallic=1 WHERE code='PLATINUM';

-- Momento en que la organización quedó sin pago vigente. Pasados 30 días se eliminan sus datos.
ALTER TABLE organizations ADD COLUMN payment_lapsed_at DATETIME NULL;
