\set ON_ERROR_STOP on
BEGIN;
\o /dev/null
\ir _helpers.sql
\ir _fixtures.sql

INSERT INTO accounting_entries (id, organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by) VALUES
  ('00000000-0000-0000-0000-000000000e21', '00000000-0000-0000-0000-00000000000a', 'TRX-A-1', 'income', '2026-10-01', 100, '00000000-0000-0000-0000-0000000000d1', 'A entry', '00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-000000000e22', '00000000-0000-0000-0000-00000000000b', 'TRX-B-1', 'income', '2026-10-01', 200, '00000000-0000-0000-0000-0000000000d3', 'B entry', '00000000-0000-0000-0000-0000000000b1');
INSERT INTO notifications (user_id, type) VALUES ('00000000-0000-0000-0000-0000000000a1', 'n.one'), ('00000000-0000-0000-0000-0000000000b1', 'n.two');

SET LOCAL ROLE guc_app;
SELECT set_config('app.organization_ids', '00000000-0000-0000-0000-00000000000a', true);
SELECT set_config('app.user_id', '00000000-0000-0000-0000-0000000000a1', true);

SELECT pg_temp.expect_true('only own entries are visible', (SELECT count(*) FROM accounting_entries) = 1 AND (SELECT organization_id FROM accounting_entries) = '00000000-0000-0000-0000-00000000000a');
SELECT pg_temp.expect_true('direct access by id to another organization returns nothing', (SELECT count(*) FROM accounting_entries WHERE id = '00000000-0000-0000-0000-000000000e22') = 0);
SELECT pg_temp.expect_true('only own organization is visible', (SELECT count(*) FROM organizations) = 1);
SELECT pg_temp.expect_true('memberships are isolated', (SELECT count(*) FROM organization_memberships) = 3);
SELECT pg_temp.expect_true('grants are isolated', (SELECT count(*) FROM access_grants) = 3);
SELECT pg_temp.expect_true('system roles remain visible', (SELECT count(*) FROM roles WHERE organization_id IS NULL) >= 9);
SELECT pg_temp.expect_true('parties are isolated', (SELECT count(*) FROM business_parties) = 2);
SELECT pg_temp.expect_true('only own notifications', (SELECT count(*) FROM notifications) = 1);

SELECT pg_temp.expect_error('insert into another organization is denied', $q$
  INSERT INTO accounting_entries (organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000b', 'TRX-B-2', 'income', '2026-10-01', 1, '00000000-0000-0000-0000-0000000000d3', 'x', '00000000-0000-0000-0000-0000000000a1')
$q$, '42501');
SELECT pg_temp.expect_ok('insert into own organization', $q$
  INSERT INTO accounting_entries (organization_id, entry_number, kind, entry_date, amount, category_id, description, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'TRX-A-2', 'income', '2026-10-01', 1, '00000000-0000-0000-0000-0000000000d1', 'x', '00000000-0000-0000-0000-0000000000a1')
$q$);
UPDATE accounting_entries SET description = 'hijack' WHERE organization_id = '00000000-0000-0000-0000-00000000000b';
DELETE FROM accounting_entries WHERE organization_id = '00000000-0000-0000-0000-00000000000b';
RESET ROLE;
SELECT pg_temp.expect_true('foreign rows were untouched', (SELECT description FROM accounting_entries WHERE id = '00000000-0000-0000-0000-000000000e22') = 'B entry');
SET LOCAL ROLE guc_app;

SELECT pg_temp.expect_error('an organization cannot be created for someone else', $q$
  INSERT INTO organizations (kind, legal_name, created_by) VALUES ('individual', 'Sneaky', '00000000-0000-0000-0000-0000000000b1')
$q$, '42501');
SELECT pg_temp.expect_ok('a user creates their own organization', $q$
  INSERT INTO organizations (id, kind, legal_name, created_by) VALUES ('00000000-0000-0000-0000-00000000000c', 'individual', 'Mine', '00000000-0000-0000-0000-0000000000a1')
$q$);
SELECT pg_temp.expect_error('audit rows cannot be updated by the application role', $q$UPDATE audit_events SET reason = 'x'$q$, '42501');
SELECT pg_temp.expect_error('reference data is read-only for the application', $q$INSERT INTO state_transitions VALUES ('x', 'a', 'b')$q$, '42501');
SELECT pg_temp.expect_error('permissions are read-only for the application', $q$DELETE FROM role_permissions$q$, '42501');
SELECT pg_temp.expect_ok('numbering works under RLS', $q$SELECT next_sequence_value('00000000-0000-0000-0000-00000000000a', 'invoice', 2026)$q$);
SELECT pg_temp.expect_error('numbering is denied for a foreign organization', $q$SELECT next_sequence_value('00000000-0000-0000-0000-00000000000b', 'invoice', 2026)$q$, '42501');

SELECT set_config('app.organization_ids', '', true);
SELECT pg_temp.expect_true(
  'no organization context hides tenant data but creators retain their own organizations',
  (SELECT count(*) FROM accounting_entries) = 0
    AND (SELECT count(*) FROM invoices) = 0
    AND (SELECT count(*) FROM organizations WHERE id = '00000000-0000-0000-0000-00000000000b') = 0
    AND (SELECT count(*) FROM organizations WHERE created_by = '00000000-0000-0000-0000-0000000000a1') = 2
);
SELECT set_config('app.organization_ids', '00000000-0000-0000-0000-00000000000a,00000000-0000-0000-0000-00000000000b', true);
SELECT pg_temp.expect_true('an accountant of two clients sees both', (SELECT count(*) FROM accounting_entries) >= 2);

ROLLBACK;
