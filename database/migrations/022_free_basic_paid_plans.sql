-- Básico es gratuito; los demás planes se cobran desde el primer período.
ALTER TABLE subscriptions MODIFY billing_period ENUM('MONTHLY','ANNUAL','TRIAL','FREE') NOT NULL;
ALTER TABLE subscriptions MODIFY end_date DATETIME NULL;
UPDATE plans SET monthly_price=0,annual_price=0,trial_days=0 WHERE code='BASIC';
UPDATE plans SET trial_days=0 WHERE code IN ('STANDARD','PREMIUM','PLATINUM');
-- Las pruebas locales de Básico no tienen cobros ni vencimiento.
UPDATE subscriptions s JOIN plans p ON p.id=s.plan_id
SET s.billing_period='FREE',s.status='ACTIVE',s.agreed_price=0,s.end_date=NULL,
    s.next_billing_date=NULL,s.auto_renew=0
WHERE p.code='BASIC' AND s.stripe_subscription_id IS NULL AND s.status IN ('TRIAL','ACTIVE');
