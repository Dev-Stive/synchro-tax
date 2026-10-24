-- Retour arrière de 0005_tax_reference : généré par database/scripts/generate_down.py, ne pas modifier à la main.
SET LOCAL search_path = public, extensions;

DROP INDEX IF EXISTS tax_rules_obligation_type_idx;
DROP INDEX IF EXISTS organization_regime_assignments_regime_idx;
DROP TABLE IF EXISTS tax_rule_test_cases CASCADE;
DROP TABLE IF EXISTS tax_rules CASCADE;
DROP TABLE IF EXISTS tax_rule_sets CASCADE;
DROP TABLE IF EXISTS tax_obligation_types CASCADE;
DROP TABLE IF EXISTS organization_regime_assignments CASCADE;
DROP TABLE IF EXISTS tax_regimes CASCADE;
