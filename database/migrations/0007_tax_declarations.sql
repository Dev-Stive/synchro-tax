-- =============================================================================
-- Migration 0007 : obligations, calculs fiscaux et dossiers de déclaration
-- Prérequis : 0003 (organisations), 0005 (régimes, obligations et règles fiscales)
-- Contenu :
--   * obligations par organisation, période et règle applicable
--   * calculs figés avec détail des entrées et montants calculés
--   * dossiers de déclaration et événements retraçant leur cycle de vie
--   * confirmation externe séparée du statut interne et conservée comme preuve
-- =============================================================================
SET LOCAL search_path = public, extensions;

-- Obligation applicable à une organisation pour une période, générée depuis une règle. Le statut
-- affiché (retard, échéance proche) est dérivé, voir v_obligations_overview.
CREATE TABLE organization_obligations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  obligation_type_id uuid NOT NULL REFERENCES tax_obligation_types (id),
  rule_id uuid NOT NULL REFERENCES tax_rules (id),
  period_start date NOT NULL,
  period_end date NOT NULL,
  due_date date NOT NULL,
  status obligation_status NOT NULL DEFAULT 'open',
  generated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  waived_reason text,
  UNIQUE (organization_id, obligation_type_id, period_start, period_end),
  UNIQUE (id, organization_id),
  CONSTRAINT organization_obligations_period CHECK (period_end >= period_start),
  CONSTRAINT organization_obligations_completed CHECK ((status = 'completed') = (completed_at IS NOT NULL)),
  CONSTRAINT organization_obligations_waived CHECK ((status = 'waived') = (waived_reason IS NOT NULL))
);
CREATE INDEX organization_obligations_due_idx ON organization_obligations (organization_id, due_date) WHERE status = 'open';
CREATE INDEX organization_obligations_rule_idx ON organization_obligations (rule_id);

-- Estimation fiscale figée : entrées, règle, résultat, explication. Append-only. is_official est
-- calculé par la base.
CREATE TABLE tax_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  obligation_id uuid NOT NULL,
  rule_id uuid NOT NULL REFERENCES tax_rules (id),
  period_start date NOT NULL,
  period_end date NOT NULL,
  inputs jsonb NOT NULL CHECK (jsonb_typeof(inputs) = 'object'),
  result_amount numeric(18,2) NOT NULL CHECK (result_amount >= 0),
  currency char(3) NOT NULL DEFAULT 'XAF' REFERENCES currencies (code),
  explanation jsonb NOT NULL CHECK (jsonb_typeof(explanation) IN ('object','array')),
  is_official boolean NOT NULL DEFAULT false,
  is_demonstration boolean NOT NULL DEFAULT false,
  calculated_by uuid NOT NULL REFERENCES users (id),
  calculated_at timestamptz NOT NULL DEFAULT now(),
  supersedes_id uuid,
  UNIQUE (id, organization_id),
  FOREIGN KEY (obligation_id, organization_id) REFERENCES organization_obligations (id, organization_id),
  FOREIGN KEY (supersedes_id, organization_id) REFERENCES tax_calculations (id, organization_id),
  CONSTRAINT tax_calculations_period CHECK (period_end >= period_start),
  CONSTRAINT tax_calculations_demo_not_official CHECK (NOT (is_demonstration AND is_official))
);
CREATE INDEX tax_calculations_obligation_idx ON tax_calculations (obligation_id, calculated_at DESC);
CREATE INDEX tax_calculations_rule_idx ON tax_calculations (rule_id);
-- BEFORE delete or update : Refuse toute modification ou suppression : sert aux tables en ajout
-- seul.
CREATE TRIGGER tax_calculations_append_only BEFORE UPDATE OR DELETE ON tax_calculations FOR EACH ROW EXECUTE FUNCTION reject_mutation();

-- Écritures comptables ayant servi à un calcul. Permet de retrouver l'origine de chaque montant.
CREATE TABLE tax_calculation_entries (
  calculation_id uuid NOT NULL,
  accounting_entry_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  amount_used numeric(18,2) NOT NULL CHECK (amount_used > 0),
  PRIMARY KEY (calculation_id, accounting_entry_id),
  FOREIGN KEY (calculation_id, organization_id) REFERENCES tax_calculations (id, organization_id),
  FOREIGN KEY (accounting_entry_id, organization_id) REFERENCES accounting_entries (id, organization_id)
);
CREATE INDEX tax_calculation_entries_entry_idx ON tax_calculation_entries (accounting_entry_id);
-- BEFORE delete or update : Refuse toute modification ou suppression : sert aux tables en ajout
-- seul.
CREATE TRIGGER tax_calculation_entries_append_only BEFORE UPDATE OR DELETE ON tax_calculation_entries FOR EACH ROW EXECUTE FUNCTION reject_mutation();

-- Dossier de déclaration (UC-05, UC-06). status est un statut interne ; la confirmation officielle
-- est portée par external_reference, external_confirmed_at et confirmation_source.
CREATE TABLE declaration_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  reference text NOT NULL CHECK (reference ~ '^[A-Z]{2,5}-[0-9]{4}-[0-9]{3,6}$'),
  obligation_id uuid NOT NULL,
  calculation_id uuid,
  status declaration_status NOT NULL DEFAULT 'draft',
  is_sandbox boolean NOT NULL DEFAULT false,
  review_required boolean NOT NULL DEFAULT false,
  prepared_by uuid REFERENCES users (id),
  prepared_at timestamptz,
  reviewed_by uuid REFERENCES users (id),
  reviewed_at timestamptz,
  review_note text,
  submission_mode submission_mode,
  submission_idempotency_key uuid UNIQUE,
  submitted_by uuid REFERENCES users (id),
  submitted_at timestamptz,
  external_reference text,
  external_confirmed_at timestamptz,
  confirmation_source confirmation_source,
  rejection_reason text,
  error_detail text,
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, reference),
  UNIQUE (id, organization_id),
  FOREIGN KEY (obligation_id, organization_id) REFERENCES organization_obligations (id, organization_id),
  FOREIGN KEY (calculation_id, organization_id) REFERENCES tax_calculations (id, organization_id),
  CONSTRAINT declaration_cases_prepared_trace CHECK (status IN ('draft','cancelled') OR (prepared_by IS NOT NULL AND prepared_at IS NOT NULL)),
  CONSTRAINT declaration_cases_calculation_required CHECK (status IN ('draft','cancelled') OR calculation_id IS NOT NULL),
  CONSTRAINT declaration_cases_review_trace CHECK (NOT review_required OR status NOT IN ('ready','submitting','submitted','accepted') OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND reviewed_by <> prepared_by)),
  CONSTRAINT declaration_cases_submission_trace CHECK (status NOT IN ('submitting','submitted','accepted') OR (submitted_by IS NOT NULL AND submission_mode IS NOT NULL AND submission_idempotency_key IS NOT NULL)),
  CONSTRAINT declaration_cases_submitted_date CHECK (status NOT IN ('submitted','accepted') OR submitted_at IS NOT NULL),
  CONSTRAINT declaration_cases_accepted_needs_proof CHECK (status <> 'accepted' OR (external_reference IS NOT NULL AND external_confirmed_at IS NOT NULL AND confirmation_source IS NOT NULL)),
  CONSTRAINT declaration_cases_confirmation_only_when_accepted CHECK (external_confirmed_at IS NULL OR status = 'accepted'),
  CONSTRAINT declaration_cases_rejection_reason CHECK (status <> 'rejected' OR (rejection_reason IS NOT NULL AND char_length(btrim(rejection_reason)) > 0))
);
CREATE UNIQUE INDEX declaration_cases_active_obligation_key ON declaration_cases (obligation_id) WHERE status <> 'cancelled';
CREATE INDEX declaration_cases_org_status_idx ON declaration_cases (organization_id, status, created_at DESC);
CREATE INDEX declaration_cases_calculation_idx ON declaration_cases (calculation_id) WHERE calculation_id IS NOT NULL;
-- BEFORE update : Met à jour updated_at à chaque modification.
CREATE TRIGGER declaration_cases_set_updated_at BEFORE UPDATE ON declaration_cases FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Historique des transitions et des échanges d'un dossier. Alimenté par trigger pour les
-- changements de statut. Append-only.
CREATE TABLE declaration_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  declaration_case_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  event_type declaration_event_type NOT NULL,
  from_status declaration_status,
  to_status declaration_status,
  actor_user_id uuid REFERENCES users (id),
  actor_system text,
  external_reference text,
  request_summary jsonb CHECK (request_summary IS NULL OR jsonb_typeof(request_summary) = 'object'),
  response_summary jsonb CHECK (response_summary IS NULL OR jsonb_typeof(response_summary) = 'object'),
  note text,
  idempotency_key text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (declaration_case_id, organization_id) REFERENCES declaration_cases (id, organization_id),
  CONSTRAINT declaration_events_actor CHECK (actor_user_id IS NOT NULL OR actor_system IS NOT NULL),
  CONSTRAINT declaration_events_status_change CHECK (event_type <> 'status_change' OR to_status IS NOT NULL)
);
CREATE INDEX declaration_events_case_idx ON declaration_events (declaration_case_id, occurred_at);
CREATE UNIQUE INDEX declaration_events_idempotency_key ON declaration_events (declaration_case_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
-- BEFORE delete or update : Refuse toute modification ou suppression : sert aux tables en ajout
-- seul.
CREATE TRIGGER declaration_events_append_only BEFORE UPDATE OR DELETE ON declaration_events FOR EACH ROW EXECUTE FUNCTION reject_mutation();
