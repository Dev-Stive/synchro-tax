\set ON_ERROR_STOP on
BEGIN;
\o /dev/null
\ir _helpers.sql
\ir _fixtures.sql

SELECT pg_temp.expect_ok('draft invoice', $q$
  INSERT INTO invoices (id, organization_id, party_id, issue_date, due_date, subtotal, tax_total, total, created_by)
  VALUES ('00000000-0000-0000-0000-000000000a01', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', '2026-10-13', '2026-11-12', 125000, 0, 125000, '00000000-0000-0000-0000-0000000000a2')
$q$);
SELECT pg_temp.expect_error('total must equal subtotal plus tax', $q$
  INSERT INTO invoices (organization_id, party_id, subtotal, tax_total, total, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', 100, 10, 100, '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('due date cannot precede issue date', $q$
  INSERT INTO invoices (organization_id, party_id, issue_date, due_date, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', '2026-10-13', '2026-10-01', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('customer of another organization is rejected', $q$
  INSERT INTO invoices (organization_id, party_id, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000a2')
$q$, '23503');
SELECT pg_temp.expect_error('credit note needs a target', $q$
  INSERT INTO invoices (organization_id, doc_type, party_id, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'credit_note', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');

SELECT pg_temp.expect_error('cannot issue without lines', $q$
  UPDATE invoices SET status = 'issued', number = 'INV-2026-0001', issued_at = now(), issued_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000a01'
$q$, '23514');
SELECT pg_temp.expect_error('line quantity must be positive', $q$
  INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 1, 'Service', 0, 125000, 0, 0)
$q$, '23514');
SELECT pg_temp.expect_error('line of another organization is rejected', $q$
  INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax)
  VALUES ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000a01', 1, 'Service', 1, 125000, 125000, 0)
$q$, '23503');
INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax)
VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 1, 'Spreadsheet training', 1, 100000, 100000, 0);
SELECT pg_temp.expect_error('totals must match the lines', $q$
  UPDATE invoices SET status = 'issued', number = 'INV-2026-0001', issued_at = now(), issued_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000a01'
$q$, '23514');
INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax)
VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 2, 'Materials', 1, 25000, 25000, 0);
SELECT pg_temp.expect_error('a supplier-only party cannot be billed', $q$
  UPDATE invoices SET party_id = '00000000-0000-0000-0000-0000000000f2' WHERE id = '00000000-0000-0000-0000-000000000a01';
  UPDATE invoices SET status = 'issued', number = 'INV-2026-0001', issued_at = now(), issued_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000a01';
$q$, '23514');
SELECT pg_temp.expect_ok('issue the invoice', $q$
  UPDATE invoices SET status = 'issued', number = 'INV-2026-0001', issued_at = now(), issued_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000a01'
$q$);
SELECT pg_temp.expect_error('issued invoice is immutable', $q$UPDATE invoices SET total = 1, subtotal = 1 WHERE id = '00000000-0000-0000-0000-000000000a01'$q$, '55000');
SELECT pg_temp.expect_error('issued invoice lines are immutable', $q$UPDATE invoice_lines SET unit_price = 1 WHERE invoice_id = '00000000-0000-0000-0000-000000000a01'$q$, '55000');
SELECT pg_temp.expect_error('lines cannot be added after issue', $q$
  INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 3, 'Late', 1, 1, 1, 0)
$q$, '55000');
SELECT pg_temp.expect_error('issued invoice cannot be deleted', $q$DELETE FROM invoices WHERE id = '00000000-0000-0000-0000-000000000a01'$q$, '55000');
SELECT pg_temp.expect_error('a document cannot be created already issued', $q$
  INSERT INTO invoices (organization_id, number, status, party_id, created_by, issued_at, issued_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'INV-2026-0099', 'issued', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a2', now(), '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
INSERT INTO invoices (id, organization_id, party_id, subtotal, tax_total, total, created_by) VALUES ('00000000-0000-0000-0000-000000000a05', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', 10, 0, 10, '00000000-0000-0000-0000-0000000000a2');
INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax) VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a05', 1, 'x', 1, 10, 10, 0);
SELECT pg_temp.expect_error('invoice number is unique per type and organization', $q$
  UPDATE invoices SET status = 'issued', number = 'INV-2026-0001', issued_at = now(), issued_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000a05'
$q$, '23505');
SELECT pg_temp.expect_ok('mark as sent', $q$UPDATE invoices SET sent_at = now() WHERE id = '00000000-0000-0000-0000-000000000a01'$q$);
SELECT pg_temp.expect_true('displayed as sent', (SELECT display_status FROM v_invoice_balances WHERE invoice_id = '00000000-0000-0000-0000-000000000a01') = 'sent');

SELECT pg_temp.expect_ok('credit note against an invoice', $q$
  INSERT INTO invoices (organization_id, doc_type, party_id, credited_invoice_id, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'credit_note', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000a01', '00000000-0000-0000-0000-0000000000a2')
$q$);
SELECT pg_temp.expect_error('credit note cannot target a credit note', $q$
  INSERT INTO invoices (organization_id, doc_type, party_id, credited_invoice_id, created_by)
  SELECT '00000000-0000-0000-0000-00000000000a', 'credit_note', '00000000-0000-0000-0000-0000000000f1', id, '00000000-0000-0000-0000-0000000000a2' FROM invoices WHERE doc_type = 'credit_note'
$q$, '23514');

SELECT pg_temp.expect_error('payment on a draft is refused', $q$
  INSERT INTO invoices (id, organization_id, party_id, subtotal, tax_total, total, created_by)
  VALUES ('00000000-0000-0000-0000-000000000a02', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', 10, 0, 10, '00000000-0000-0000-0000-0000000000a2');
  INSERT INTO invoice_payments (organization_id, invoice_id, amount, paid_on, method, source, status, confirmed_at, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a02', 10, '2026-10-14', 'cash', 'manual', 'confirmed', now(), '00000000-0000-0000-0000-0000000000a2');
$q$, '23514');
SELECT pg_temp.expect_ok('manual partial payment', $q$
  INSERT INTO invoice_payments (id, organization_id, invoice_id, amount, paid_on, method, source, status, confirmed_at, created_by)
  VALUES ('00000000-0000-0000-0000-000000000b01', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 89000, '2026-10-14', 'cash', 'manual', 'confirmed', now(), '00000000-0000-0000-0000-0000000000a2')
$q$);
SELECT pg_temp.expect_true('displayed as partially paid', (SELECT display_status || ':' || balance::text FROM v_invoice_balances WHERE invoice_id = '00000000-0000-0000-0000-000000000a01') = 'partially_paid:36000.00');
SELECT pg_temp.expect_error('payments cannot exceed the total', $q$
  INSERT INTO invoice_payments (organization_id, invoice_id, amount, paid_on, method, source, status, confirmed_at, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 40000, '2026-10-15', 'cash', 'manual', 'confirmed', now(), '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('confirmed payment is immutable', $q$UPDATE invoice_payments SET amount = 1 WHERE id = '00000000-0000-0000-0000-000000000b01'$q$, '55000');
SELECT pg_temp.expect_error('provider payment needs an attempt', $q$
  INSERT INTO invoice_payments (organization_id, invoice_id, amount, paid_on, method, source, status, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 1000, '2026-10-15', 'mobile_money', 'provider', 'pending_confirmation', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('failed payment needs a reason', $q$
  INSERT INTO invoice_payments (organization_id, invoice_id, amount, paid_on, method, source, status, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 1000, '2026-10-15', 'cash', 'manual', 'failed', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('an invoice with payments cannot be cancelled', $q$
  UPDATE invoices SET status = 'cancelled', cancelled_at = now(), cancelled_by = '00000000-0000-0000-0000-0000000000a2', cancellation_reason = 'erreur' WHERE id = '00000000-0000-0000-0000-000000000a01'
$q$, '23514');
SELECT pg_temp.expect_ok('settle the balance', $q$
  INSERT INTO invoice_payments (organization_id, invoice_id, amount, paid_on, method, source, status, confirmed_at, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a01', 36000, '2026-10-16', 'bank_transfer', 'manual', 'confirmed', now(), '00000000-0000-0000-0000-0000000000a2')
$q$);
SELECT pg_temp.expect_true('displayed as paid', (SELECT display_status FROM v_invoice_balances WHERE invoice_id = '00000000-0000-0000-0000-000000000a01') = 'paid');
INSERT INTO invoices (id, organization_id, party_id, issue_date, due_date, subtotal, tax_total, total, created_by) VALUES ('00000000-0000-0000-0000-000000000a03', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', CURRENT_DATE - 40, CURRENT_DATE - 10, 500, 0, 500, '00000000-0000-0000-0000-0000000000a2');
INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax) VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a03', 1, 'x', 1, 500, 500, 0);
UPDATE invoices SET status = 'issued', number = 'INV-2026-0002', issued_at = now(), issued_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000a03';
SELECT pg_temp.expect_true('displayed as overdue', (SELECT display_status FROM v_invoice_balances WHERE invoice_id = '00000000-0000-0000-0000-000000000a03') = 'overdue');
INSERT INTO invoices (id, organization_id, party_id, created_by) VALUES ('00000000-0000-0000-0000-000000000a04', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a2');
INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax) VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a04', 1, 'x', 1, 1, 1, 0);
DELETE FROM invoices WHERE id = '00000000-0000-0000-0000-000000000a04';
SELECT pg_temp.expect_true('lines gone with the draft', NOT EXISTS (SELECT 1 FROM invoice_lines WHERE invoice_id = '00000000-0000-0000-0000-000000000a04'));

ROLLBACK;
