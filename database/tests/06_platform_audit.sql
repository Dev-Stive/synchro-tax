\set ON_ERROR_STOP on
BEGIN;
\o /dev/null
\ir _helpers.sql
\ir _fixtures.sql

SELECT pg_temp.expect_ok('first audit event', $q$
  INSERT INTO audit_events (actor_type, actor_user_id, organization_id, action, object_type, object_id, outcome, correlation_id, ip_address, metadata)
  VALUES ('user', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'accounting.entry_validated', 'accounting_entry', 'TRX-2026-0001', 'success', gen_random_uuid(), '203.0.113.7', '{"amount":315000}')
$q$);
INSERT INTO audit_events (actor_type, actor_user_id, action, outcome, reason) VALUES ('support', '00000000-0000-0000-0000-0000000000a3', 'support.account_lookup', 'success', 'ticket SUP-1042');
INSERT INTO audit_events (actor_type, action, outcome) VALUES ('system', 'integration.callback_rejected', 'denied');
SELECT pg_temp.expect_true('chain links consecutive rows', (SELECT count(*) FROM audit_events WHERE prev_hash IS NOT NULL) = (SELECT count(*) - 1 FROM audit_events));
SELECT pg_temp.expect_true('chain verifies', verify_audit_chain() IS NULL);
SELECT pg_temp.expect_error('audit rows cannot be updated', $q$UPDATE audit_events SET outcome = 'success'$q$, '55000');
SELECT pg_temp.expect_error('audit rows cannot be deleted', $q$DELETE FROM audit_events$q$, '55000');
SELECT pg_temp.expect_error('audit table cannot be truncated', $q$TRUNCATE audit_events$q$, '55000');
SELECT pg_temp.expect_error('a user event needs a user', $q$INSERT INTO audit_events (actor_type, action, outcome) VALUES ('user', 'x.y', 'success')$q$, '23514');
SELECT pg_temp.expect_error('action format', $q$INSERT INTO audit_events (actor_type, action, outcome) VALUES ('system', 'Bad Action!', 'success')$q$, '23514');
SELECT pg_temp.expect_error('metadata is bounded', $q$INSERT INTO audit_events (actor_type, action, outcome, metadata) VALUES ('system', 'x.y', 'success', jsonb_build_object('blob', repeat(md5(random()::text), 2000)))$q$, '23514');
ALTER TABLE audit_events DISABLE TRIGGER audit_events_no_update;
UPDATE audit_events SET reason = 'tampered' WHERE action = 'support.account_lookup';
ALTER TABLE audit_events ENABLE TRIGGER audit_events_no_update;
SELECT pg_temp.expect_true('tampering is detected', verify_audit_chain() = (SELECT id FROM audit_events WHERE action = 'support.account_lookup'));

SELECT pg_temp.expect_ok('support ticket', $q$
  INSERT INTO support_tickets (id, requester_user_id, category, subject, priority) VALUES ('00000000-0000-0000-0000-000000005a01', '00000000-0000-0000-0000-0000000000a3', 'Declarations', 'Cannot see my September declaration', 'high')
$q$);
SELECT pg_temp.expect_true('ticket numbers are generated', (SELECT ticket_number ~ '^SUP-[0-9]{4,}$' FROM support_tickets WHERE id = '00000000-0000-0000-0000-000000005a01'));
SELECT pg_temp.expect_true('support view masks contact and name', (SELECT requester_label = 'Preparer T.' FROM v_support_tickets_masked WHERE id = '00000000-0000-0000-0000-000000005a01'));
UPDATE users SET phone_e164 = '+237699012218', phone_verified_at = now() WHERE id = '00000000-0000-0000-0000-0000000000a3';
SELECT pg_temp.expect_true('phone is masked', (SELECT contact_masked = '+237 ••• •• 18' FROM v_support_tickets_masked WHERE id = '00000000-0000-0000-0000-000000005a01'));
SELECT pg_temp.expect_error('ticket cannot be resolved without a date', $q$UPDATE support_tickets SET status = 'resolved' WHERE id = '00000000-0000-0000-0000-000000005a01'$q$, '23514');
SELECT pg_temp.expect_ok('internal note', $q$INSERT INTO support_ticket_messages (ticket_id, author_user_id, body, is_internal) VALUES ('00000000-0000-0000-0000-000000005a01', '00000000-0000-0000-0000-0000000000c1', 'Guiding user to the filter', true)$q$);
SELECT pg_temp.expect_error('messages are append-only', $q$UPDATE support_ticket_messages SET body = 'x'$q$, '55000');
SELECT pg_temp.expect_ok('resolve ticket', $q$UPDATE support_tickets SET status = 'resolved', resolved_at = now() WHERE id = '00000000-0000-0000-0000-000000005a01'$q$);
SELECT pg_temp.expect_ok('reopen ticket', $q$UPDATE support_tickets SET status = 'open', resolved_at = NULL WHERE id = '00000000-0000-0000-0000-000000005a01'$q$);

INSERT INTO notifications (id, user_id, type, params) VALUES ('00000000-0000-0000-0000-000000006a01', '00000000-0000-0000-0000-0000000000a1', 'declaration.awaiting_review', '{"reference":"DCL-2026-009"}');
INSERT INTO notification_deliveries (notification_id, channel) VALUES ('00000000-0000-0000-0000-000000006a01', 'in_app'), ('00000000-0000-0000-0000-000000006a01', 'sms');
SELECT pg_temp.expect_error('one delivery per channel', $q$INSERT INTO notification_deliveries (notification_id, channel) VALUES ('00000000-0000-0000-0000-000000006a01', 'sms')$q$, '23505');
SELECT pg_temp.expect_error('sent delivery needs a date', $q$UPDATE notification_deliveries SET status = 'sent' WHERE channel = 'sms'$q$, '23514');
SELECT pg_temp.expect_true('unread count', (SELECT count(*) FROM notifications WHERE user_id = '00000000-0000-0000-0000-0000000000a1' AND read_at IS NULL) = 1);
SELECT pg_temp.expect_error('related object comes as a pair', $q$INSERT INTO notifications (user_id, type, related_object_type) VALUES ('00000000-0000-0000-0000-0000000000a1', 'x.y', 'invoice')$q$, '23514');

INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, dedupe_key, payload) VALUES ('declaration_case', 'DCL-2026-009', 'declaration.submitted', 'decl-9-submit', '{}');
SELECT pg_temp.expect_error('outbox events are deduplicated', $q$INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, dedupe_key, payload) VALUES ('declaration_case', 'DCL-2026-009', 'declaration.submitted', 'decl-9-submit', '{}')$q$, '23505');
SELECT pg_temp.expect_error('outbox payload must be an object', $q$INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, payload) VALUES ('x', '1', 'x.y', '[]')$q$, '23514');

-- 0023 : `name` → `label` sur integration_connections.
INSERT INTO integration_connections (id, code, kind, environment, label) VALUES ('00000000-0000-0000-0000-000000000cc2', 'sms-sandbox', 'sms', 'sandbox', 'SMS sandbox');
SELECT pg_temp.expect_ok('integration exchange logged', $q$INSERT INTO integration_exchanges (connection_id, direction, operation, http_status, duration_ms) VALUES ('00000000-0000-0000-0000-000000000cc2', 'outbound', 'send_sms', 202, 180)$q$);
SELECT pg_temp.expect_error('exchange log is append-only', $q$DELETE FROM integration_exchanges$q$, '55000');
SELECT pg_temp.expect_error('http status range', $q$INSERT INTO integration_exchanges (connection_id, direction, operation, http_status) VALUES ('00000000-0000-0000-0000-000000000cc2', 'outbound', 'x', 999)$q$, '23514');

SELECT pg_temp.expect_ok('api idempotency key', $q$INSERT INTO api_idempotency_keys (user_id, idempotency_key, request_fingerprint, expires_at) VALUES ('00000000-0000-0000-0000-0000000000a1', 'req-key-0001', 'sha256:abc', now() + interval '1 day')$q$);
SELECT pg_temp.expect_error('api idempotency key is unique per user', $q$INSERT INTO api_idempotency_keys (user_id, idempotency_key, request_fingerprint, expires_at) VALUES ('00000000-0000-0000-0000-0000000000a1', 'req-key-0001', 'sha256:def', now() + interval '1 day')$q$, '23505');

-- ⚠️ Le CHECK "enabled real provider needs a connection" n'existe plus (0023).
-- Voir la note dans payment_sql.sql — réintroduire si 0023 ajoute le CHECK
-- équivalent sur `integration_provider_id`.
SELECT pg_temp.expect_error('sequence years are bounded', $q$INSERT INTO document_sequences (organization_id, sequence_key, sequence_year) VALUES ('00000000-0000-0000-0000-00000000000a', 'invoice', 1999)$q$, '23514');
SELECT pg_temp.expect_error('only reference organizations in sequences', $q$INSERT INTO document_sequences (organization_id, sequence_key, sequence_year) VALUES (gen_random_uuid(), 'invoice', 2026)$q$, '23503');

ROLLBACK;