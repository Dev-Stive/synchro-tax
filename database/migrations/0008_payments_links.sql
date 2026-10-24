-- =============================================================================
-- Migration 0008 : paiements, prestataires, intégrations et pièces liées
-- Prérequis : 0003 (organisations et accès), 0004 (documents), 0006 (factures), 0007 (obligations)
-- Contenu :
--   * connexions externes sans secret en clair et prestataires de paiement
--   * tentatives idempotentes, événements de paiement et reçus vérifiables
--   * règlements manuels ou prestataires rattachés aux factures
--   * liens entre les pièces justificatives et les objets métier
-- =============================================================================
SET LOCAL search_path = public, extensions;

-- Connexions d'intégration. Aucune connexion de production ne peut être activée sans accès
-- confirmé et preuve. Aucun secret : seulement une référence vers le coffre.
CREATE TABLE integration_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9_-]+$'),
  kind integration_kind NOT NULL,
  environment integration_environment NOT NULL,
  name text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT false,
  base_url text CHECK (base_url IS NULL OR base_url ~ '^https://'),
  secret_reference text,
  access_confirmed boolean NOT NULL DEFAULT false,
  evidence_reference text,
  owner_contact text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT integration_connections_production_needs_proof CHECK (
    NOT (is_enabled AND environment = 'production')
    OR (access_confirmed AND evidence_reference IS NOT NULL AND char_length(btrim(evidence_reference)) > 0)
  )
);
-- BEFORE update : Met à jour updated_at à chaque modification.
CREATE TRIGGER integration_connections_set_updated_at BEFORE UPDATE ON integration_connections FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Prestataires de paiement. Un prestataire réel exige une connexion d'intégration ; le prestataire
-- sandbox est signalé et ses reçus aussi.
CREATE TABLE payment_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9_-]+$'),
  name text NOT NULL,
  kind provider_kind NOT NULL,
  is_enabled boolean NOT NULL DEFAULT false,
  is_sandbox boolean NOT NULL DEFAULT false,
  integration_connection_id uuid REFERENCES integration_connections (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_providers_sandbox_flag CHECK ((kind = 'sandbox') = is_sandbox),
  CONSTRAINT payment_providers_real_needs_connection CHECK (is_sandbox OR NOT is_enabled OR integration_connection_id IS NOT NULL)
);

-- Tentative de paiement (UC-07). Statut interne ; succeeded exige un événement vérifié du
-- prestataire. Identité et montant immuables.
CREATE TABLE payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  purpose payment_purpose NOT NULL,
  declaration_case_id uuid,
  provider_id uuid NOT NULL REFERENCES payment_providers (id),
  internal_reference text NOT NULL UNIQUE CHECK (internal_reference ~ '^[A-Z0-9-]{8,40}$'),
  idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 120),
  amount numeric(18,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL DEFAULT 'XAF' REFERENCES currencies (code),
  method payment_method NOT NULL,
  provider_reference text,
  status payment_status NOT NULL DEFAULT 'created',
  status_reason text,
  requested_by uuid NOT NULL REFERENCES users (id),
  requested_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  confirmed_at timestamptz,
  failed_at timestamptz,
  UNIQUE (organization_id, idempotency_key),
  UNIQUE (id, organization_id),
  FOREIGN KEY (declaration_case_id, organization_id) REFERENCES declaration_cases (id, organization_id),
  CONSTRAINT payment_attempts_purpose_target CHECK ((purpose = 'tax_obligation') = (declaration_case_id IS NOT NULL)),
  CONSTRAINT payment_attempts_success_needs_proof CHECK (status NOT IN ('succeeded','refunded') OR (confirmed_at IS NOT NULL AND provider_reference IS NOT NULL)),
  CONSTRAINT payment_attempts_failure_date CHECK (status <> 'failed' OR failed_at IS NOT NULL),
  CONSTRAINT payment_attempts_expiry CHECK (status <> 'expired' OR expires_at IS NOT NULL)
);
CREATE UNIQUE INDEX payment_attempts_provider_reference_key ON payment_attempts (provider_id, provider_reference) WHERE provider_reference IS NOT NULL;
CREATE INDEX payment_attempts_declaration_idx ON payment_attempts (declaration_case_id) WHERE declaration_case_id IS NOT NULL;
CREATE INDEX payment_attempts_org_status_idx ON payment_attempts (organization_id, status, requested_at DESC);
CREATE INDEX payment_attempts_pending_idx ON payment_attempts (expires_at) WHERE status IN ('created','pending');

-- Callbacks et interrogations du prestataire. Identifiant d'événement unique : un callback rejoué
-- est ignoré. Seul le résultat de traitement est modifiable.
CREATE TABLE payment_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payment_attempt_id uuid NOT NULL REFERENCES payment_attempts (id),
  provider_id uuid NOT NULL REFERENCES payment_providers (id),
  provider_event_id text NOT NULL,
  event_type text NOT NULL,
  reported_status payment_status,
  raw_status text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object' AND pg_column_size(payload) <= 16384),
  signature_verified boolean NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  processing_error text,
  UNIQUE (provider_id, provider_event_id)
);
CREATE INDEX payment_events_attempt_idx ON payment_events (payment_attempt_id, received_at);
CREATE INDEX payment_events_unprocessed_idx ON payment_events (received_at) WHERE processed_at IS NULL;

-- Reçu d'un paiement confirmé. Append-only. is_sandbox reprend le statut du prestataire.
CREATE TABLE payment_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  payment_attempt_id uuid NOT NULL UNIQUE,
  receipt_number text NOT NULL,
  provider_receipt_reference text,
  amount numeric(18,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL REFERENCES currencies (code),
  is_sandbox boolean NOT NULL,
  document_id uuid,
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, receipt_number),
  FOREIGN KEY (payment_attempt_id, organization_id) REFERENCES payment_attempts (id, organization_id),
  FOREIGN KEY (document_id, organization_id) REFERENCES documents (id, organization_id)
);
-- BEFORE delete or update : Refuse toute modification ou suppression : sert aux tables en ajout
-- seul.
CREATE TRIGGER payment_receipts_append_only BEFORE UPDATE OR DELETE ON payment_receipts FOR EACH ROW EXECUTE FUNCTION reject_mutation();

-- Règlements reçus d'un client. manual : enregistré par l'utilisateur. provider : confirmé
-- seulement par une tentative de paiement réussie.
CREATE TABLE invoice_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  invoice_id uuid NOT NULL,
  amount numeric(18,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL DEFAULT 'XAF' REFERENCES currencies (code),
  paid_on date NOT NULL,
  method payment_method NOT NULL,
  source invoice_payment_source NOT NULL,
  status invoice_payment_status NOT NULL,
  payment_attempt_id uuid UNIQUE,
  accounting_entry_id uuid UNIQUE,
  note text,
  failure_reason text,
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  FOREIGN KEY (invoice_id, organization_id) REFERENCES invoices (id, organization_id),
  FOREIGN KEY (payment_attempt_id, organization_id) REFERENCES payment_attempts (id, organization_id),
  FOREIGN KEY (accounting_entry_id, organization_id) REFERENCES accounting_entries (id, organization_id),
  CONSTRAINT invoice_payments_source_link CHECK ((source = 'provider') = (payment_attempt_id IS NOT NULL)),
  CONSTRAINT invoice_payments_confirmed_date CHECK ((status IN ('confirmed','reversed')) = (confirmed_at IS NOT NULL)),
  CONSTRAINT invoice_payments_failed_reason CHECK (status <> 'failed' OR failure_reason IS NOT NULL)
);
CREATE INDEX invoice_payments_invoice_idx ON invoice_payments (invoice_id, status);
CREATE INDEX invoice_payments_org_idx ON invoice_payments (organization_id, paid_on DESC);

-- Rattachement d'une pièce à exactement une cible (écriture, facture, déclaration, paiement ou
-- profil), avec clés étrangères réelles.
CREATE TABLE document_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  document_id uuid NOT NULL,
  accounting_entry_id uuid,
  invoice_id uuid,
  declaration_case_id uuid,
  payment_attempt_id uuid,
  organization_profile boolean NOT NULL DEFAULT false,
  linked_by uuid NOT NULL REFERENCES users (id),
  linked_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (document_id, organization_id) REFERENCES documents (id, organization_id),
  FOREIGN KEY (accounting_entry_id, organization_id) REFERENCES accounting_entries (id, organization_id),
  FOREIGN KEY (invoice_id, organization_id) REFERENCES invoices (id, organization_id),
  FOREIGN KEY (declaration_case_id, organization_id) REFERENCES declaration_cases (id, organization_id),
  FOREIGN KEY (payment_attempt_id, organization_id) REFERENCES payment_attempts (id, organization_id),
  CONSTRAINT document_links_exactly_one_target CHECK (num_nonnulls(accounting_entry_id, invoice_id, declaration_case_id, payment_attempt_id) + (CASE WHEN organization_profile THEN 1 ELSE 0 END) = 1)
);
CREATE UNIQUE INDEX document_links_entry_key ON document_links (document_id, accounting_entry_id) WHERE accounting_entry_id IS NOT NULL;
CREATE UNIQUE INDEX document_links_invoice_key ON document_links (document_id, invoice_id) WHERE invoice_id IS NOT NULL;
CREATE UNIQUE INDEX document_links_declaration_key ON document_links (document_id, declaration_case_id) WHERE declaration_case_id IS NOT NULL;
CREATE UNIQUE INDEX document_links_payment_key ON document_links (document_id, payment_attempt_id) WHERE payment_attempt_id IS NOT NULL;
CREATE UNIQUE INDEX document_links_profile_key ON document_links (document_id) WHERE organization_profile;
CREATE INDEX document_links_entry_idx ON document_links (accounting_entry_id) WHERE accounting_entry_id IS NOT NULL;
CREATE INDEX document_links_invoice_idx ON document_links (invoice_id) WHERE invoice_id IS NOT NULL;
CREATE INDEX document_links_declaration_idx ON document_links (declaration_case_id) WHERE declaration_case_id IS NOT NULL;
CREATE INDEX document_links_payment_idx ON document_links (payment_attempt_id) WHERE payment_attempt_id IS NOT NULL;
