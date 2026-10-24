-- =============================================================================
-- Migration 0005 : référentiel fiscal versionné et cas de test des règles
-- Prérequis : 0001 (types fiscaux), 0003 (organisations et accès)
-- Contenu :
--   * régimes fiscaux et affectations aux organisations
--   * types d'obligation fiscale et périodes de validité
--   * jeux de règles publiés après validation par deux personnes distinctes
--   * règles structurées, paramètres et cas de test associés
--   * aucun taux ni régime de référence n'est inventé ou chargé ici
-- =============================================================================
SET LOCAL search_path = public, extensions;

-- Régimes fiscaux du référentiel. Vide : aucun régime n'est inventé (D-007).
CREATE TABLE tax_regimes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9_]+$'),
  label text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Régime d'une organisation sur une période, avec la source de l'affectation. Pas de
-- chevauchement.
CREATE TABLE organization_regime_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  regime_id uuid NOT NULL REFERENCES tax_regimes (id),
  valid_during daterange NOT NULL,
  source text NOT NULL CHECK (source IN ('declared_by_user','determined_by_rules','official_confirmation')),
  assigned_by uuid REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organization_regime_assignments_range CHECK (NOT isempty(valid_during) AND NOT lower_inf(valid_during)),
  CONSTRAINT organization_regime_assignments_no_overlap EXCLUDE USING gist (organization_id WITH =, valid_during WITH &&)
);
CREATE INDEX organization_regime_assignments_regime_idx ON organization_regime_assignments (regime_id);

-- Types d'obligation (déclaration, état, renouvellement) et leur fréquence. Vide : à renseigner
-- avec le validateur fiscal.
CREATE TABLE tax_obligation_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9_]+$'),
  label text NOT NULL,
  description text,
  frequency tax_frequency NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Version d'un jeu de règles fiscales : source officielle, validité, validateur. Une version
-- validée est immuable et ne peut chevaucher une autre.
CREATE TABLE tax_rule_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL CHECK (code ~ '^[a-z0-9_.-]+$'),
  version integer NOT NULL CHECK (version > 0),
  name text NOT NULL,
  status rule_set_status NOT NULL DEFAULT 'draft',
  is_demonstration boolean NOT NULL DEFAULT false,
  source_reference text,
  source_url text,
  published_on date,
  valid_during daterange,
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  validated_by uuid REFERENCES users (id),
  validated_at timestamptz,
  retired_at timestamptz,
  UNIQUE (code, version),
  CONSTRAINT tax_rule_sets_validity_range CHECK (valid_during IS NULL OR (NOT isempty(valid_during) AND NOT lower_inf(valid_during))),
  CONSTRAINT tax_rule_sets_validated_is_documented CHECK (
    status NOT IN ('validated','retired')
    OR is_demonstration
    OR (source_reference IS NOT NULL AND char_length(btrim(source_reference)) > 0 AND validated_by IS NOT NULL AND validated_at IS NOT NULL AND valid_during IS NOT NULL)
  ),
  CONSTRAINT tax_rule_sets_demo_never_validated CHECK (NOT (is_demonstration AND status IN ('validated','retired'))),
  CONSTRAINT tax_rule_sets_two_person_validation CHECK (is_demonstration OR validated_by IS NULL OR validated_by <> created_by),
  CONSTRAINT tax_rule_sets_retired_has_date CHECK ((status = 'retired') = (retired_at IS NOT NULL)),
  CONSTRAINT tax_rule_sets_no_overlapping_validity EXCLUDE USING gist (code WITH =, valid_during WITH &&) WHERE (status = 'validated' AND NOT is_demonstration)
);

-- Règle d'un type d'obligation dans un jeu : applicabilité, formule et échéance sous forme
-- structurée. Aucun code exécutable stocké.
CREATE TABLE tax_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_set_id uuid NOT NULL REFERENCES tax_rule_sets (id),
  obligation_type_id uuid NOT NULL REFERENCES tax_obligation_types (id),
  applicability jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(applicability) = 'object'),
  formula jsonb NOT NULL CHECK (jsonb_typeof(formula) = 'object'),
  due_date_rule jsonb NOT NULL CHECK (jsonb_typeof(due_date_rule) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rule_set_id, obligation_type_id)
);
CREATE INDEX tax_rules_obligation_type_idx ON tax_rules (obligation_type_id);

-- Cas de test d'une règle. Au moins un par règle avant validation.
CREATE TABLE tax_rule_test_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid NOT NULL REFERENCES tax_rules (id),
  name text NOT NULL,
  inputs jsonb NOT NULL CHECK (jsonb_typeof(inputs) = 'object'),
  expected jsonb NOT NULL CHECK (jsonb_typeof(expected) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rule_id, name)
);
