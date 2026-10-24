-- Retour arrière de 0004_accounting : généré par database/scripts/generate_down.py, ne pas modifier à la main.
SET LOCAL search_path = public, extensions;

DROP TRIGGER IF EXISTS accounting_entries_set_updated_at ON accounting_entries;
DROP TRIGGER IF EXISTS business_parties_set_updated_at ON business_parties;
DROP INDEX IF EXISTS accounting_entries_description_trgm_idx;
DROP INDEX IF EXISTS accounting_entries_duplicate_idx;
DROP INDEX IF EXISTS accounting_entries_corrects_idx;
DROP INDEX IF EXISTS accounting_entries_party_idx;
DROP INDEX IF EXISTS accounting_entries_category_idx;
DROP INDEX IF EXISTS accounting_entries_org_kind_status_idx;
DROP INDEX IF EXISTS accounting_entries_org_date_idx;
DROP INDEX IF EXISTS documents_hash_idx;
DROP INDEX IF EXISTS documents_org_created_idx;
DROP INDEX IF EXISTS business_parties_name_trgm_idx;
DROP INDEX IF EXISTS business_parties_org_idx;
DROP TABLE IF EXISTS accounting_entries CASCADE;
DROP TABLE IF EXISTS documents CASCADE;
DROP TABLE IF EXISTS business_parties CASCADE;
DROP TABLE IF EXISTS accounting_periods CASCADE;
DROP TABLE IF EXISTS accounting_categories CASCADE;
