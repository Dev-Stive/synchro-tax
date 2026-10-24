-- Retour arrière de 0007_tax_declarations : généré par database/scripts/generate_down.py, ne pas modifier à la main.
SET LOCAL search_path = public, extensions;

DROP TRIGGER IF EXISTS declaration_events_append_only ON declaration_events;
DROP TRIGGER IF EXISTS declaration_cases_set_updated_at ON declaration_cases;
DROP TRIGGER IF EXISTS tax_calculation_entries_append_only ON tax_calculation_entries;
DROP TRIGGER IF EXISTS tax_calculations_append_only ON tax_calculations;
DROP INDEX IF EXISTS declaration_events_idempotency_key;
DROP INDEX IF EXISTS declaration_events_case_idx;
DROP INDEX IF EXISTS declaration_cases_calculation_idx;
DROP INDEX IF EXISTS declaration_cases_org_status_idx;
DROP INDEX IF EXISTS declaration_cases_active_obligation_key;
DROP INDEX IF EXISTS tax_calculation_entries_entry_idx;
DROP INDEX IF EXISTS tax_calculations_rule_idx;
DROP INDEX IF EXISTS tax_calculations_obligation_idx;
DROP INDEX IF EXISTS organization_obligations_rule_idx;
DROP INDEX IF EXISTS organization_obligations_due_idx;
DROP TABLE IF EXISTS declaration_events CASCADE;
DROP TABLE IF EXISTS declaration_cases CASCADE;
DROP TABLE IF EXISTS tax_calculation_entries CASCADE;
DROP TABLE IF EXISTS tax_calculations CASCADE;
DROP TABLE IF EXISTS organization_obligations CASCADE;
