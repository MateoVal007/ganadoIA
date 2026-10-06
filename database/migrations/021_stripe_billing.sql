-- Integración con Stripe: vínculo de clientes y suscripciones, proveedor de pago y control de webhooks.
ALTER TABLE organizations
  ADD COLUMN stripe_customer_id VARCHAR(64) NULL,
  ADD UNIQUE KEY uq_organization_stripe_customer (stripe_customer_id);

ALTER TABLE subscriptions
  ADD COLUMN stripe_subscription_id VARCHAR(64) NULL,
  ADD COLUMN cancel_at_period_end TINYINT(1) NOT NULL DEFAULT 0,
  ADD UNIQUE KEY uq_subscription_stripe (stripe_subscription_id);

ALTER TABLE payments
  MODIFY provider ENUM('PAYPAL','PAYPAL_SIMULATION','MANUAL','OTHER','STRIPE')
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL;

-- Stripe puede reenviar el mismo evento; guardarlo evita procesarlo dos veces.
CREATE TABLE IF NOT EXISTS stripe_events (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  type VARCHAR(100) NOT NULL,
  processed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
