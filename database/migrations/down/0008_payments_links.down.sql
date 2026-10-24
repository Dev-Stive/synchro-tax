-- Retour arrière de 0008_payments_links : généré par database/scripts/generate_down.py, ne pas modifier à la main.
SET LOCAL search_path = public, extensions;

DROP TRIGGER IF EXISTS payment_receipts_append_only ON payment_receipts;
DROP TRIGGER IF EXISTS integration_connections_set_updated_at ON integration_connections;
DROP INDEX IF EXISTS document_links_payment_idx;
DROP INDEX IF EXISTS document_links_declaration_idx;
DROP INDEX IF EXISTS document_links_invoice_idx;
DROP INDEX IF EXISTS document_links_entry_idx;
DROP INDEX IF EXISTS document_links_profile_key;
DROP INDEX IF EXISTS document_links_payment_key;
DROP INDEX IF EXISTS document_links_declaration_key;
DROP INDEX IF EXISTS document_links_invoice_key;
DROP INDEX IF EXISTS document_links_entry_key;
DROP INDEX IF EXISTS invoice_payments_org_idx;
DROP INDEX IF EXISTS invoice_payments_invoice_idx;
DROP INDEX IF EXISTS payment_events_unprocessed_idx;
DROP INDEX IF EXISTS payment_events_attempt_idx;
DROP INDEX IF EXISTS payment_attempts_pending_idx;
DROP INDEX IF EXISTS payment_attempts_org_status_idx;
DROP INDEX IF EXISTS payment_attempts_declaration_idx;
DROP INDEX IF EXISTS payment_attempts_provider_reference_key;
DROP TABLE IF EXISTS document_links CASCADE;
DROP TABLE IF EXISTS invoice_payments CASCADE;
DROP TABLE IF EXISTS payment_receipts CASCADE;
DROP TABLE IF EXISTS payment_events CASCADE;
DROP TABLE IF EXISTS payment_attempts CASCADE;
DROP TABLE IF EXISTS payment_providers CASCADE;
DROP TABLE IF EXISTS integration_connections CASCADE;
