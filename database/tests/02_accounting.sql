\set ON_ERROR_STOP on
BEGIN;
\o /dev/null
\ir _helpers.sql
\ir _fixtures.sql

SELECT pg_temp.expect_ok('draft entry', $q$
  INSERT INTO accounting_entries (id, organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by)
  VALUES ('00000000-0000-0000-0000-000000000e01', '00000000-0000-0000-0000-00000000000a', 'TRX-2026-0001', 'income', '2026-10-06', 315000, '00000000-0000-0000-0000-0000000000d1', 'Cash sales', '00000000-0000-0000-0000-0000000000a2')
$q$);
SELECT pg_temp.expect_error('amount must be positive', $q$
  INSERT INTO accounting_entries (organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'TRX-2026-0002', 'income', '2026-10-06', 0, '00000000-0000-0000-0000-0000000000d1', 'Zero', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('entry number unique per organization', $q$
  INSERT INTO accounting_entries (organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'TRX-2026-0001', 'income', '2026-10-06', 10, '00000000-0000-0000-0000-0000000000d1', 'Dup', '00000000-0000-0000-0000-0000000000a2')
$q$, '23505');
SELECT pg_temp.expect_error('category of another organization is rejected', $q$
  INSERT INTO accounting_entries (organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'TRX-2026-0003', 'income', '2026-10-06', 10, '00000000-0000-0000-0000-0000000000d3', 'Cross tenant', '00000000-0000-0000-0000-0000000000a2')
$q$, '23503');
SELECT pg_temp.expect_error('party of another organization is rejected', $q$
  INSERT INTO accounting_entries (organization_id, entry_number, kind, entry_date, amount, category_id, party_id, description, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'TRX-2026-0004', 'income', '2026-10-06', 10, '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000f3', 'Cross tenant party', '00000000-0000-0000-0000-0000000000a2')
$q$, '23503');
SELECT pg_temp.expect_error('validated entry needs traceability', $q$
  UPDATE accounting_entries SET status = 'validated' WHERE id = '00000000-0000-0000-0000-000000000e01'
$q$, '23514');
SELECT pg_temp.expect_ok('draft is editable', $q$UPDATE accounting_entries SET description = 'Cash sales - showroom' WHERE id = '00000000-0000-0000-0000-000000000e01'$q$);
SELECT pg_temp.expect_ok('validate draft', $q$
  UPDATE accounting_entries SET status = 'validated', validated_at = now(), validated_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000e01'
$q$);
SELECT pg_temp.expect_error('validated entry is immutable (amount)', $q$UPDATE accounting_entries SET amount = 1 WHERE id = '00000000-0000-0000-0000-000000000e01'$q$, '55000');
SELECT pg_temp.expect_error('validated entry is immutable (description)', $q$UPDATE accounting_entries SET description = 'edited' WHERE id = '00000000-0000-0000-0000-000000000e01'$q$, '55000');
SELECT pg_temp.expect_error('validated entry cannot be deleted', $q$DELETE FROM accounting_entries WHERE id = '00000000-0000-0000-0000-000000000e01'$q$, '55000');
SELECT pg_temp.expect_error('validated cannot go back to draft', $q$UPDATE accounting_entries SET status = 'draft' WHERE id = '00000000-0000-0000-0000-000000000e01'$q$, '23514');
SELECT pg_temp.expect_error('cannot be marked corrected without correcting entry', $q$UPDATE accounting_entries SET status = 'corrected' WHERE id = '00000000-0000-0000-0000-000000000e01'$q$, '23514');

SELECT pg_temp.expect_error('correction needs a reason', $q$
  INSERT INTO accounting_entries (organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by, corrects_entry_id)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'TRX-2026-0005', 'income', '2026-10-06', 300000, '00000000-0000-0000-0000-0000000000d1', 'Fix', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000e01')
$q$, '23514');
SELECT pg_temp.expect_error('correction must keep the kind', $q$
  INSERT INTO accounting_entries (organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by, corrects_entry_id, correction_reason)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'TRX-2026-0006', 'expense', '2026-10-06', 300000, '00000000-0000-0000-0000-0000000000d2', 'Fix', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000e01', 'wrong kind')
$q$, '23514');
SELECT pg_temp.expect_ok('traced correction', $q$
  INSERT INTO accounting_entries (id, organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by, corrects_entry_id, correction_reason, status, validated_at, validated_by)
  VALUES ('00000000-0000-0000-0000-000000000e02', '00000000-0000-0000-0000-00000000000a', 'TRX-2026-0007', 'income', '2026-10-06', 300000, '00000000-0000-0000-0000-0000000000d1', 'Cash sales - corrected amount', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000e01', 'montant mal saisi', 'validated', now(), '00000000-0000-0000-0000-0000000000a2');
  UPDATE accounting_entries SET status = 'corrected' WHERE id = '00000000-0000-0000-0000-000000000e01';
$q$);
SELECT pg_temp.expect_true('cashflow ignores corrected originals', (SELECT income FROM v_monthly_cashflow WHERE organization_id = '00000000-0000-0000-0000-00000000000a' AND month = '2026-10-01') = 300000);
SELECT pg_temp.expect_error('corrected is final', $q$UPDATE accounting_entries SET status = 'cancelled', cancelled_at = now(), cancelled_by = '00000000-0000-0000-0000-0000000000a2', cancellation_reason = 'x' WHERE id = '00000000-0000-0000-0000-000000000e01'$q$, '23514');

SELECT pg_temp.expect_ok('close a period', $q$
  INSERT INTO accounting_periods (organization_id, period, status, closed_at, closed_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '[2026-09-01,2026-10-01)', 'closed', now(), '00000000-0000-0000-0000-0000000000a1')
$q$);
SELECT pg_temp.expect_error('periods cannot overlap', $q$
  INSERT INTO accounting_periods (organization_id, period) VALUES ('00000000-0000-0000-0000-00000000000a', '[2026-09-15,2026-10-15)')
$q$, '23P01');
SELECT pg_temp.expect_error('closed period needs closing trace', $q$
  INSERT INTO accounting_periods (organization_id, period, status) VALUES ('00000000-0000-0000-0000-00000000000a', '[2026-07-01,2026-08-01)', 'closed')
$q$, '23514');
SELECT pg_temp.expect_ok('draft inside closed period is allowed', $q$
  INSERT INTO accounting_entries (id, organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by)
  VALUES ('00000000-0000-0000-0000-000000000e03', '00000000-0000-0000-0000-00000000000a', 'TRX-2026-0008', 'expense', '2026-09-20', 45000, '00000000-0000-0000-0000-0000000000d2', 'Late receipt', '00000000-0000-0000-0000-0000000000a2')
$q$);
SELECT pg_temp.expect_error('validation inside a closed period is refused', $q$
  UPDATE accounting_entries SET status = 'validated', validated_at = now(), validated_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000e03'
$q$, '23514');
SELECT pg_temp.expect_ok('draft can be cancelled', $q$
  UPDATE accounting_entries SET status = 'cancelled', cancelled_at = now(), cancelled_by = '00000000-0000-0000-0000-0000000000a2', cancellation_reason = 'doublon' WHERE id = '00000000-0000-0000-0000-000000000e03'
$q$);

SELECT pg_temp.expect_true('receipt_missing flags an undocumented validated entry', (SELECT receipt_missing FROM v_accounting_entries_overview WHERE id = '00000000-0000-0000-0000-000000000e02'));
INSERT INTO documents (id, organization_id, uploaded_by, kind, original_filename, mime_type, size_bytes, sha256, storage_key, scan_status, scanned_at)
VALUES ('00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a2', 'receipt', 'recu.pdf', 'application/pdf', 1000, repeat('a', 64), 'k/recu-1', 'clean', now());
INSERT INTO document_links (organization_id, document_id, accounting_entry_id, linked_by)
VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-000000000e02', '00000000-0000-0000-0000-0000000000a2');
SELECT pg_temp.expect_true('linked document clears receipt_missing', NOT (SELECT receipt_missing FROM v_accounting_entries_overview WHERE id = '00000000-0000-0000-0000-000000000e02'));
SELECT pg_temp.expect_error('document cannot be linked twice to the same entry', $q$
  INSERT INTO document_links (organization_id, document_id, accounting_entry_id, linked_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-000000000e02', '00000000-0000-0000-0000-0000000000a2')
$q$, '23505');
SELECT pg_temp.expect_error('a link needs exactly one target', $q$
  INSERT INTO document_links (organization_id, document_id, linked_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('a document of another organization cannot be linked', $q$
  INSERT INTO document_links (organization_id, document_id, accounting_entry_id, linked_by)
  VALUES ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000d01', '00000000-0000-0000-0000-000000000e03', '00000000-0000-0000-0000-0000000000b1')
$q$, '23503');
SELECT pg_temp.expect_error('documents are soft-deleted only', $q$DELETE FROM documents$q$, '55000');
SELECT pg_temp.expect_error('document metadata is immutable', $q$UPDATE documents SET sha256 = repeat('b', 64)$q$, '55000');
SELECT pg_temp.expect_ok('soft delete a document', $q$UPDATE documents SET deleted_at = now(), deleted_by = '00000000-0000-0000-0000-0000000000a2'$q$);
INSERT INTO documents (id, organization_id, uploaded_by, kind, original_filename, mime_type, size_bytes, sha256, storage_key, scan_status, scanned_at)
VALUES ('00000000-0000-0000-0000-000000000d02', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a2', 'receipt', 'virus.pdf', 'application/pdf', 1000, repeat('c', 64), 'k/virus', 'infected', now());
SELECT pg_temp.expect_error('infected document cannot be linked', $q$
  INSERT INTO document_links (organization_id, document_id, accounting_entry_id, linked_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000d02', '00000000-0000-0000-0000-000000000e02', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');

SELECT pg_temp.expect_error('party needs a role', $q$INSERT INTO business_parties (organization_id, name) VALUES ('00000000-0000-0000-0000-00000000000a', 'Nobody')$q$, '23514');
SELECT pg_temp.expect_true('document numbering is sequential', (SELECT next_sequence_value('00000000-0000-0000-0000-00000000000a', 'invoice', 2026)) = 1 AND (SELECT next_sequence_value('00000000-0000-0000-0000-00000000000a', 'invoice', 2026)) = 2 AND (SELECT next_sequence_value('00000000-0000-0000-0000-00000000000a', 'invoice', 2027)) = 1 AND (SELECT next_sequence_value('00000000-0000-0000-0000-00000000000b', 'invoice', 2026)) = 1);

ROLLBACK;
