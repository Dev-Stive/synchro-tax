-- Billing records for platform-owned integration subscriptions.
-- These are deliberately separate from organization-issued invoices and
-- payment_attempts, which represent tenant tax/invoice payments.
BEGIN;

SET LOCAL search_path = public, extensions;

ALTER TABLE integration_subscriptions
  ADD COLUMN price_amount_snapshot numeric(18,2),
  ADD COLUMN price_currency_snapshot char(3),
  ADD COLUMN billing_interval_snapshot text;

UPDATE integration_subscriptions s
   SET price_amount_snapshot = p.price_amount,
       price_currency_snapshot = p.price_currency,
       billing_interval_snapshot = p.billing_interval
  FROM integration_plans p
 WHERE p.id = s.plan_id;

ALTER TABLE integration_subscriptions
  ALTER COLUMN price_amount_snapshot SET NOT NULL,
  ALTER COLUMN price_currency_snapshot SET NOT NULL,
  ALTER COLUMN billing_interval_snapshot SET NOT NULL,
  ADD CONSTRAINT integration_subscriptions_billing_interval_snapshot_check
    CHECK (billing_interval_snapshot IN ('one_time','monthly','annual','usage')),
  ADD CONSTRAINT integration_subscriptions_id_organization_key
    UNIQUE (id, organization_id),
  DROP CONSTRAINT integration_subscriptions_active_trace,
  ADD CONSTRAINT integration_subscriptions_active_trace CHECK (
    status <> 'active'
    OR (
      activated_at IS NOT NULL
      AND (
        current_period_end IS NOT NULL
        OR price_amount_snapshot = 0
        OR billing_interval_snapshot IN ('one_time','usage')
      )
    )
  );

COMMENT ON COLUMN integration_subscriptions.price_amount_snapshot IS
  'Prix exact convenu à la création ou au changement de plan. Ne suit pas les changements ultérieurs du catalogue.';
COMMENT ON COLUMN integration_subscriptions.price_currency_snapshot IS
  'Devise ISO 4217 figée avec le prix de la souscription.';
COMMENT ON COLUMN integration_subscriptions.billing_interval_snapshot IS
  'Périodicité figée avec le prix; permet de conserver la durée facturée après évolution du plan.';

CREATE TABLE integration_subscription_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  subscription_id uuid NOT NULL,
  payment_provider_id uuid NOT NULL REFERENCES payment_providers (id),
  integration_connection_id uuid NOT NULL REFERENCES integration_connections (id),
  internal_reference text NOT NULL UNIQUE
    CHECK (internal_reference ~ '^[A-Z0-9-]{8,40}$'),
  idempotency_key text NOT NULL
    CHECK (char_length(idempotency_key) BETWEEN 8 AND 120),
  amount numeric(18,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL REFERENCES currencies (code),
  billing_interval text NOT NULL
    CHECK (billing_interval IN ('one_time','monthly','annual','usage')),
  payment_method payment_method NOT NULL,
  provider_reference text,
  checkout_url text CHECK (checkout_url IS NULL OR checkout_url ~ '^https://'),
  status text NOT NULL DEFAULT 'created'
    CHECK (status IN (
      'created','pending','succeeded','failed','expired','cancelled','refund_required','refunded'
    )),
  status_reason text,
  requested_by uuid NOT NULL REFERENCES users (id),
  requested_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  confirmed_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, organization_id),
  UNIQUE (organization_id, idempotency_key),
  FOREIGN KEY (subscription_id, organization_id)
    REFERENCES integration_subscriptions (id, organization_id),
  CONSTRAINT integration_subscription_charges_success_needs_proof
    CHECK (status NOT IN ('succeeded','refund_required','refunded')
      OR (confirmed_at IS NOT NULL AND provider_reference IS NOT NULL)),
  CONSTRAINT integration_subscription_charges_failure_date
    CHECK (status <> 'failed' OR failed_at IS NOT NULL),
  CONSTRAINT integration_subscription_charges_expiry
    CHECK (status <> 'expired' OR expires_at IS NOT NULL)
);

CREATE UNIQUE INDEX integration_subscription_charges_provider_reference_key
  ON integration_subscription_charges (payment_provider_id, provider_reference)
  WHERE provider_reference IS NOT NULL;
CREATE UNIQUE INDEX integration_subscription_charges_one_open_per_subscription_key
  ON integration_subscription_charges (subscription_id)
  WHERE status IN ('created','pending');
CREATE INDEX integration_subscription_charges_subscription_idx
  ON integration_subscription_charges (subscription_id, requested_at DESC);
CREATE INDEX integration_subscription_charges_pending_idx
  ON integration_subscription_charges (expires_at)
  WHERE status IN ('created','pending');
CREATE TRIGGER integration_subscription_charges_set_updated_at
  BEFORE UPDATE ON integration_subscription_charges
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE integration_subscription_charges ENABLE ROW LEVEL SECURITY;
CREATE POLICY integration_subscription_charges_organization_access
  ON integration_subscription_charges
  FOR ALL TO guc_app
  USING (organization_id = ANY (app_organization_ids()))
  WITH CHECK (organization_id = ANY (app_organization_ids()));
CREATE POLICY integration_subscription_charges_platform_read
  ON integration_subscription_charges
  FOR SELECT TO guc_app
  USING (app_has_platform_permission('platform.manage_integrations'));
GRANT SELECT, INSERT, UPDATE ON integration_subscription_charges TO guc_app;

COMMENT ON TABLE integration_subscription_charges IS
  'Charges de souscriptions GUC vers ses organisations clientes; distinctes des paiements de factures émises par ces organisations.';
COMMENT ON COLUMN integration_subscription_charges.payment_provider_id IS
  'Connecteur de paiement plateforme utilisé pour cette charge.';
COMMENT ON COLUMN integration_subscription_charges.integration_connection_id IS
  'Connexion exacte dont le secret et les paramètres ont été utilisés pour l’initiation; conserve la clé de vérification des événements associés.';
COMMENT ON COLUMN integration_subscription_charges.internal_reference IS
  'Référence marchande unique générée par le serveur et transmise au prestataire.';
COMMENT ON COLUMN integration_subscription_charges.idempotency_key IS
  'Clé client bornée au tenant pour empêcher la création répétée d’une même charge.';
COMMENT ON COLUMN integration_subscription_charges.amount IS
  'Montant positif figé au moment de la création de la charge.';
COMMENT ON COLUMN integration_subscription_charges.currency IS
  'Devise ISO 4217 figée au moment de la création de la charge.';
COMMENT ON COLUMN integration_subscription_charges.billing_interval IS
  'Périodicité facturée figée au moment de la création de la charge.';
COMMENT ON COLUMN integration_subscription_charges.payment_method IS
  'Canal de paiement choisi pour cette charge.';
COMMENT ON COLUMN integration_subscription_charges.provider_reference IS
  'Référence distante immuable retournée par le prestataire.';
COMMENT ON COLUMN integration_subscription_charges.checkout_url IS
  'URL HTTPS de paiement hébergée par le prestataire; jamais une URL fournie par le client.';
COMMENT ON COLUMN integration_subscription_charges.status IS
  'État interne de la charge; le succès requiert un événement prestataire vérifié et vérifié par interrogation.';

CREATE TABLE integration_subscription_payment_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  charge_id uuid NOT NULL REFERENCES integration_subscription_charges (id),
  payment_provider_id uuid NOT NULL REFERENCES payment_providers (id),
  provider_event_id text NOT NULL CHECK (char_length(provider_event_id) BETWEEN 1 AND 255),
  event_type text NOT NULL CHECK (char_length(event_type) BETWEEN 1 AND 160),
  reported_status text CHECK (reported_status IS NULL OR reported_status IN (
    'pending','succeeded','failed','expired','refunded'
  )),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(payload) = 'object' AND pg_column_size(payload) <= 16384),
  signature_verified boolean NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  processing_error text,
  UNIQUE (payment_provider_id, provider_event_id)
);
CREATE INDEX integration_subscription_payment_events_charge_idx
  ON integration_subscription_payment_events (charge_id, received_at);
CREATE INDEX integration_subscription_payment_events_unprocessed_idx
  ON integration_subscription_payment_events (received_at)
  WHERE processed_at IS NULL;

ALTER TABLE integration_subscription_payment_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON integration_subscription_payment_events TO guc_app;
GRANT USAGE, SELECT ON SEQUENCE integration_subscription_payment_events_id_seq TO guc_app;

COMMENT ON TABLE integration_subscription_payment_events IS
  'Journal idempotent et minimisé des webhooks de paiement des souscriptions; accès d’écriture réservé au traitement système.';
COMMENT ON COLUMN integration_subscription_payment_events.provider_event_id IS
  'Identifiant d’événement du fournisseur, ou empreinte stable du corps brut si le fournisseur ne fournit pas d’identifiant.';
COMMENT ON COLUMN integration_subscription_payment_events.payload IS
  'Métadonnées minimisées; ne contient ni secret, ni données personnelles du payeur, ni corps brut du webhook.';
COMMENT ON COLUMN integration_subscription_payment_events.signature_verified IS
  'Vrai uniquement après validation cryptographique de la signature et du statut distant.';

CREATE FUNCTION integration_subscription_charge_guard()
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
     WHERE p.code = 'notchpay'
       AND c.environment = 'production'
       AND c.is_enabled
       AND c.access_confirmed
       AND c.secret_reference IS NOT NULL
     ORDER BY c.is_primary DESC, c.code
     LIMIT 1;

    IF v_subscription.id IS NULL
      OR v_subscription.status <> 'pending'
      OR NEW.amount IS DISTINCT FROM v_subscription.price_amount_snapshot
      OR NEW.currency IS DISTINCT FROM v_subscription.price_currency_snapshot
      OR NEW.billing_interval IS DISTINCT FROM v_subscription.billing_interval_snapshot
      OR NOT v_payment_provider.is_enabled
      OR v_payment_provider.code <> 'notchpay'
      OR v_payment_provider.integration_provider_id IS DISTINCT FROM v_connection.provider_id
      OR NOT EXISTS (
        SELECT 1
          FROM integration_connections c
         WHERE c.id = NEW.integration_connection_id
           AND c.provider_id = v_connection.provider_id
           AND c.environment = 'production'
           AND c.is_enabled
           AND c.access_confirmed
           AND c.secret_reference IS NOT NULL
      ) THEN
      RAISE EXCEPTION 'subscription charge is not eligible for the configured payment provider'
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
CREATE TRIGGER integration_subscription_charges_guard
  BEFORE INSERT OR UPDATE ON integration_subscription_charges
  FOR EACH ROW EXECUTE FUNCTION integration_subscription_charge_guard();

CREATE FUNCTION integration_subscription_payment_event_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM integration_subscription_charges c
     WHERE c.id = NEW.charge_id
       AND c.payment_provider_id = NEW.payment_provider_id
  ) THEN
    RAISE EXCEPTION 'subscription payment event provider does not match charge'
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER integration_subscription_payment_events_guard
  BEFORE INSERT ON integration_subscription_payment_events
  FOR EACH ROW EXECUTE FUNCTION integration_subscription_payment_event_guard();

CREATE FUNCTION integration_subscription_snapshot_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_plan integration_plans;
BEGIN
  IF TG_OP = 'UPDATE'
    AND ROW(
      NEW.plan_id, NEW.price_amount_snapshot, NEW.price_currency_snapshot,
      NEW.billing_interval_snapshot
    ) IS DISTINCT FROM ROW(
      OLD.plan_id, OLD.price_amount_snapshot, OLD.price_currency_snapshot,
      OLD.billing_interval_snapshot
    ) THEN
    IF OLD.status <> 'pending'
      OR EXISTS (
        SELECT 1
          FROM integration_subscription_charges c
         WHERE c.subscription_id = OLD.id
      ) THEN
      RAISE EXCEPTION 'subscription price can change only before the first checkout'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' OR NEW.plan_id IS DISTINCT FROM OLD.plan_id THEN
    SELECT * INTO v_plan
      FROM integration_plans
     WHERE id = NEW.plan_id
       AND provider_id = NEW.provider_id
       AND is_active;
    IF v_plan.id IS NULL THEN
      RAISE EXCEPTION 'active plan does not belong to subscription provider'
        USING ERRCODE = '23503';
    END IF;
    NEW.price_amount_snapshot := v_plan.price_amount;
    NEW.price_currency_snapshot := v_plan.price_currency;
    NEW.billing_interval_snapshot := v_plan.billing_interval;
  ELSIF TG_OP = 'UPDATE'
    AND ROW(
      NEW.price_amount_snapshot, NEW.price_currency_snapshot,
      NEW.billing_interval_snapshot
    ) IS DISTINCT FROM ROW(
      OLD.price_amount_snapshot, OLD.price_currency_snapshot,
      OLD.billing_interval_snapshot
    ) THEN
    RAISE EXCEPTION 'subscription price snapshot is database managed'
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$$;
CREATE TRIGGER integration_subscriptions_snapshot_guard
  BEFORE INSERT OR UPDATE ON integration_subscriptions
  FOR EACH ROW EXECUTE FUNCTION integration_subscription_snapshot_guard();

-- Seed an inactive NotchPay configuration. It cannot issue live requests
-- until an operator supplies Vault credentials, confirms access and enables
-- the production connection and payment provider.
INSERT INTO integration_providers (
  code, name, kind, country_codes, api_availability, docs_url, evidence_note,
  evidence_urls, verified_on, short_summary, description, is_public
)
VALUES (
  'notchpay', 'Notch Pay', 'payment', ARRAY['CM']::char(2)[],
  'reported_unconfirmed', 'https://docs.notchpay.co/',
  'Documentation référencée mais contrat API actuel et accès marchand non vérifiés; confirmation explicite requise avant toute activation.',
  ARRAY['https://docs.notchpay.co/'], CURRENT_DATE,
  'Paiement en ligne via Notch Pay',
  'Connecteur de paiement plateforme; reste désactivé jusqu’à confirmation contractuelle et configuration des secrets.',
  false
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO integration_connections (
  code, kind, environment, label, is_enabled, base_url, access_confirmed,
  evidence_reference, provider_id, country_code, is_primary
)
SELECT
  'notchpay_production', 'payment', 'production', 'Notch Pay — Production',
  false, 'https://api.notchpay.co', false,
  'https://docs.notchpay.co/', p.id, 'CM', true
FROM integration_providers p
WHERE p.code = 'notchpay'
  AND NOT EXISTS (
    SELECT 1 FROM integration_connections c WHERE c.code = 'notchpay_production'
  );

INSERT INTO integration_capabilities (
  connection_id, capability_code, mode, is_enabled
)
SELECT c.id, capability.code, 'disabled', false
  FROM integration_connections c
  JOIN integration_providers p ON p.id = c.provider_id
  JOIN integration_capability_types capability
    ON capability.code IN ('payment.collect','payment.status')
 WHERE p.code = 'notchpay'
   AND c.code = 'notchpay_production'
ON CONFLICT (connection_id, capability_code) DO NOTHING;

INSERT INTO payment_providers (
  code, name, kind, is_enabled, is_sandbox, supported_countries,
  supported_currencies, integration_provider_id
)
SELECT
  'notchpay', 'Notch Pay', 'mobile_money', false, false,
  ARRAY['CM']::char(2)[], ARRAY['XAF']::char(3)[], p.id
FROM integration_providers p
WHERE p.code = 'notchpay'
  AND NOT EXISTS (
    SELECT 1 FROM payment_providers pp WHERE pp.code = 'notchpay'
  );

COMMIT;
