-- Retour arrière de 0006_invoicing : généré par database/scripts/generate_down.py, ne pas modifier à la main.
SET LOCAL search_path = public, extensions;

DROP TRIGGER IF EXISTS invoices_set_updated_at ON invoices;
DROP INDEX IF EXISTS invoice_lines_tax_rule_idx;
DROP INDEX IF EXISTS invoice_lines_org_idx;
DROP INDEX IF EXISTS invoices_credited_idx;
DROP INDEX IF EXISTS invoices_open_due_idx;
DROP INDEX IF EXISTS invoices_party_idx;
DROP INDEX IF EXISTS invoices_org_issue_idx;
DROP TABLE IF EXISTS invoice_lines CASCADE;
DROP TABLE IF EXISTS invoices CASCADE;
