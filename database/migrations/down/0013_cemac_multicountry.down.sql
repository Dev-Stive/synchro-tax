-- Retour arrière de 0013_cemac_multicountry : généré par database/scripts/generate_down.py, ne pas modifier à la main.
SET LOCAL search_path = public, extensions;

ALTER TABLE organizations ADD COLUMN niu text CHECK (niu IS NULL OR (niu = upper(niu) AND niu ~ '^[A-Z0-9]{5,30}$'));
UPDATE organizations o SET niu = i.value FROM organization_identifiers i WHERE i.organization_id = o.id AND i.scheme_code = 'cm_niu';
CREATE UNIQUE INDEX organizations_niu_active_key ON organizations (niu) WHERE niu IS NOT NULL AND closed_at IS NULL;
ALTER TABLE business_parties DROP CONSTRAINT IF EXISTS business_parties_identifier_pair;
ALTER TABLE business_parties DROP COLUMN IF EXISTS tax_identifier_scheme CASCADE;
ALTER TABLE business_parties RENAME COLUMN tax_identifier TO niu;
ALTER TABLE users ADD CONSTRAINT users_locale_check CHECK (locale IN ('fr','en'));
ALTER TABLE tax_rule_sets DROP CONSTRAINT IF EXISTS tax_rule_sets_no_overlapping_validity;
ALTER TABLE tax_rule_sets DROP CONSTRAINT IF EXISTS tax_rule_sets_country_code_version_key;
ALTER TABLE tax_rule_sets DROP COLUMN IF EXISTS country_code CASCADE;
ALTER TABLE tax_rule_sets DROP COLUMN IF EXISTS authority_id CASCADE;
ALTER TABLE tax_rule_sets ADD CONSTRAINT tax_rule_sets_code_version_key UNIQUE (code, version);
ALTER TABLE tax_rule_sets ADD CONSTRAINT tax_rule_sets_no_overlapping_validity EXCLUDE USING gist (code WITH =, valid_during WITH &&) WHERE (status = 'validated' AND NOT is_demonstration);

DROP TRIGGER IF EXISTS organizations_close_identifiers ON organizations;
DROP TRIGGER IF EXISTS organization_identifiers_guard ON organization_identifiers;
DROP TRIGGER IF EXISTS organizations_tax_authority_guard ON organizations;
DROP INDEX IF EXISTS organization_identifiers_primary_key;
DROP INDEX IF EXISTS organization_identifiers_active_value_key;
DROP INDEX IF EXISTS tax_authorities_country_idx;
ALTER TABLE organizations DROP CONSTRAINT IF EXISTS organizations_tax_centre_needs_authority;
ALTER TABLE organizations DROP CONSTRAINT IF EXISTS organizations_tax_centre_fk;
ALTER TABLE organizations DROP CONSTRAINT IF EXISTS organizations_country_fk;
ALTER TABLE tax_obligation_types DROP COLUMN IF EXISTS country_code CASCADE;
ALTER TABLE organizations DROP COLUMN IF EXISTS fiscal_year_start_month CASCADE;
ALTER TABLE organizations DROP COLUMN IF EXISTS tax_centre_id CASCADE;
ALTER TABLE organizations DROP COLUMN IF EXISTS tax_authority_id CASCADE;
ALTER TABLE business_parties DROP COLUMN IF EXISTS country_code CASCADE;

CREATE OR REPLACE FUNCTION organization_obligation_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_type uuid;
BEGIN
  SELECT obligation_type_id INTO v_type FROM tax_rules WHERE id = NEW.rule_id;
  IF v_type IS DISTINCT FROM NEW.obligation_type_id THEN
    RAISE EXCEPTION 'the rule does not apply to this obligation type' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
DROP TABLE IF EXISTS organization_identifiers CASCADE;
DROP TABLE IF EXISTS identifier_schemes CASCADE;
DROP TABLE IF EXISTS fiscal_years CASCADE;
DROP TABLE IF EXISTS tax_centres CASCADE;
DROP TABLE IF EXISTS tax_authorities CASCADE;
DROP TABLE IF EXISTS countries CASCADE;
DROP TABLE IF EXISTS locales CASCADE;
DROP FUNCTION IF EXISTS organization_close_identifiers() CASCADE;
DROP FUNCTION IF EXISTS organization_identifier_guard() CASCADE;
DROP FUNCTION IF EXISTS organization_tax_authority_guard() CASCADE;
