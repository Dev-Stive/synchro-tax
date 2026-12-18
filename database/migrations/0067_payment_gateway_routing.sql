-- Unify subscription payments with integration routing and audit unbound
-- fallback events without enabling any unverified payment provider.
BEGIN;

SET LOCAL search_path = public, extensions;

-- A fallback has no connection by definition, but it is still a meaningful
-- step in the execution trace and must be retained in the append-only journal.
ALTER TABLE integration_exchanges
  ALTER COLUMN connection_id DROP NOT NULL;

COMMENT ON COLUMN integration_exchanges.connection_id IS
  'Connexion utilisée pour cet échange; NULL pour un événement de routage ou un fallback sans fournisseur.';

-- Charge validity follows the selected integration provider and exact
-- production connection, rather than a hard-coded NotchPay provider code.
CREATE OR REPLACE FUNCTION integration_subscription_charge_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_subscription integration_subscriptions;
  v_payment_provider payment_providers;
  v_connection integration_connections;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO v_subscription
      FROM integration_subscriptions
     WHERE id = NEW.subscription_id
       AND organization_id = NEW.organization_id;
    SELECT * INTO v_payment_provider
      FROM payment_providers
     WHERE id = NEW.payment_provider_id;
    SELECT c.* INTO v_connection
      FROM integration_connections c
      JOIN integration_providers p ON p.id = c.provider_id
     WHERE c.id = NEW.integration_connection_id
       AND p.id = v_payment_provider.integration_provider_id
       AND p.code = v_payment_provider.code
       AND c.environment = 'production'
       AND c.is_enabled
       AND c.access_confirmed
       AND c.secret_reference IS NOT NULL;

    IF v_subscription.id IS NULL
      OR v_subscription.status <> 'pending'
      OR NEW.amount IS DISTINCT FROM v_subscription.price_amount_snapshot
      OR NEW.currency IS DISTINCT FROM v_subscription.price_currency_snapshot
      OR NEW.billing_interval IS DISTINCT FROM v_subscription.billing_interval_snapshot
      OR v_payment_provider.id IS NULL
      OR NOT v_payment_provider.is_enabled
      OR v_payment_provider.integration_provider_id IS NULL
      OR v_connection.id IS NULL THEN
      RAISE EXCEPTION 'subscription charge is not eligible for the selected payment route'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF ROW(
      NEW.organization_id, NEW.subscription_id, NEW.payment_provider_id,
      NEW.integration_connection_id,
      NEW.internal_reference, NEW.idempotency_key, NEW.amount, NEW.currency,
      NEW.billing_interval, NEW.payment_method, NEW.requested_by, NEW.requested_at
    ) IS DISTINCT FROM ROW(
      OLD.organization_id, OLD.subscription_id, OLD.payment_provider_id,
      OLD.integration_connection_id,
      OLD.internal_reference, OLD.idempotency_key, OLD.amount, OLD.currency,
      OLD.billing_interval, OLD.payment_method, OLD.requested_by, OLD.requested_at
    ) THEN
      RAISE EXCEPTION 'subscription charge identity and amount are immutable'
        USING ERRCODE = '55000';
    END IF;
    IF OLD.provider_reference IS NOT NULL
      AND NEW.provider_reference IS DISTINCT FROM OLD.provider_reference THEN
      RAISE EXCEPTION 'provider reference is immutable once set'
        USING ERRCODE = '55000';
    END IF;
    IF OLD.checkout_url IS NOT NULL
      AND NEW.checkout_url IS DISTINCT FROM OLD.checkout_url THEN
      RAISE EXCEPTION 'checkout URL is immutable once set'
        USING ERRCODE = '55000';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
      (OLD.status = 'created' AND NEW.status IN (
        'pending','succeeded','failed','expired','cancelled'
      ))
      OR (OLD.status = 'pending' AND NEW.status IN (
        'succeeded','failed','expired','cancelled','refund_required'
      ))
      OR (OLD.status IN ('failed','expired','cancelled') AND NEW.status IN (
        'succeeded','refund_required'
      ))
      OR (OLD.status = 'succeeded' AND NEW.status = 'refunded')
      OR (OLD.status = 'refund_required' AND NEW.status = 'refunded')
    ) THEN
      RAISE EXCEPTION 'invalid subscription charge status transition'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.status IN ('succeeded','refund_required','refunded')
    AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status)
    AND NOT EXISTS (
      SELECT 1
        FROM integration_subscription_payment_events e
       WHERE e.charge_id = NEW.id
         AND e.reported_status IN ('succeeded','refunded')
         AND e.signature_verified
    ) THEN
    RAISE EXCEPTION 'subscription charge success requires a verified provider event'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

-- Add explicitly inactive platform connections. No URLs, secrets, or
-- evidence are invented for providers whose protocols/access are unverified.
INSERT INTO integration_connections (
  code, kind, environment, label, is_enabled, base_url, access_confirmed,
  evidence_reference, provider_id, country_code, is_primary
)
SELECT
  provider.code || '_production',
  'payment',
  'production',
  provider.name || ' — Production',
  false,
  NULL,
  false,
  NULL,
  provider.id,
  'CM',
  false
FROM integration_providers provider
WHERE provider.code IN ('mtn_momo_cm', 'orange_money_cm')
  AND NOT EXISTS (
    SELECT 1
      FROM integration_connections connection
     WHERE connection.code = provider.code || '_production'
  );

-- The catalogue expresses the provider-specific operations supplied by the
-- project plan, while every new capability remains disabled until verified.
INSERT INTO integration_capabilities (
  connection_id, capability_code, mode, is_enabled
)
SELECT connection.id, capability.code, 'disabled', false
  FROM integration_connections connection
  JOIN integration_providers provider ON provider.id = connection.provider_id
  JOIN (
    VALUES
      ('notchpay', 'payment.collect'),
      ('notchpay', 'payment.status'),
      ('notchpay', 'payment.disburse'),
      ('mtn_momo_cm', 'payment.collect'),
      ('mtn_momo_cm', 'payment.status'),
      ('mtn_momo_cm', 'payment.refund'),
      ('orange_money_cm', 'payment.collect'),
      ('orange_money_cm', 'payment.status')
  ) AS capability(provider_code, code)
    ON capability.provider_code = provider.code
  JOIN integration_capability_types type ON type.code = capability.code
 WHERE connection.code = provider.code || '_production'
ON CONFLICT (connection_id, capability_code) DO NOTHING;

-- Preserve the separate payment-provider foreign key used by subscription
-- billing. These rows remain disabled until an operator verifies access.
INSERT INTO payment_providers (
  code, name, kind, is_enabled, is_sandbox, supported_countries,
  supported_currencies, integration_provider_id
)
SELECT provider.code, provider.name, 'mobile_money', false, false,
       ARRAY['CM']::char(2)[], ARRAY['XAF']::char(3)[], provider.id
  FROM integration_providers provider
 WHERE provider.code IN ('mtn_momo_cm', 'orange_money_cm')
   AND NOT EXISTS (
     SELECT 1 FROM payment_providers payment_provider
      WHERE payment_provider.code = provider.code
   );

COMMIT;
