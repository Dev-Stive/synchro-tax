\set ON_ERROR_STOP on
BEGIN;
\o /dev/null
\ir _helpers.sql
\ir _fixtures.sql

-- ═══════════════════════════════════════════════════════════════════════════
-- 0023 : `name` → `label` sur integration_connections.
--        `payment_providers.integration_connection_id` supprimé.
--        Connexions deviennent purement plateforme (plus d'organization_id).
-- ═══════════════════════════════════════════════════════════════════════════

SELECT pg_temp.expect_error('production integration cannot be enabled without proof', $q$
  INSERT INTO integration_connections (code, kind, environment, label, is_enabled) VALUES ('dgi-prod', 'tax_administration', 'production', 'DGI', true)
$q$, '23514');
SELECT pg_temp.expect_error('integration url must be https', $q$
  INSERT INTO integration_connections (code, kind, environment, label, base_url) VALUES ('bad-url', 'payment', 'sandbox', 'Bad', 'http://example.test')
$q$, '23514');
INSERT INTO integration_connections (id, code, kind, environment, label, is_enabled, access_confirmed, evidence_reference, base_url)
  VALUES ('00000000-0000-0000-0000-000000000cc1', 'momo-prod', 'payment', 'production', 'Mobile money', true, true, 'contrat-2026-044', 'https://api.momo.example');

SELECT pg_temp.expect_error('an enabled real provider needs an integration provider', $q$
     INSERT INTO payment_providers (code, name, kind, is_enabled) VALUES ('momo-x', 'Momo', 'mobile_money', true)
   $q$, '23514');

-- Le provider de paiement ne s'appuie plus sur la connexion : il référence
-- désormais `integration_providers`. On réutilise le provider seedé
-- `mtn_momo_cm` (kind=payment), puis on crée un `payment_providers` qui en
-- dérive pour les tests.
SELECT pg_temp.expect_error('sandbox flag must match the kind', $q$
  INSERT INTO payment_providers (code, name, kind, is_sandbox) VALUES ('fake', 'Fake', 'sandbox', false)
$q$, '23514');
INSERT INTO payment_providers (id, code, name, kind, is_enabled, is_sandbox)
  VALUES ('00000000-0000-0000-0000-000000000bb1', 'sandbox', 'Sandbox provider', 'sandbox', true, true);
INSERT INTO payment_providers (id, code, name, kind, is_enabled, integration_provider_id)
  SELECT '00000000-0000-0000-0000-000000000bb2', 'momo', 'Mobile money', 'mobile_money', true, p.id
  FROM integration_providers p WHERE p.code = 'mtn_momo_cm';
INSERT INTO payment_providers (id, code, name, kind, is_enabled, is_sandbox)
  VALUES ('00000000-0000-0000-0000-000000000bb3', 'dormant', 'Dormant sandbox', 'sandbox', false, true);

-- Facture minimale pour tester les paiements
INSERT INTO invoices (id, organization_id, party_id, issue_date, due_date, subtotal, tax_total, total, created_by)
  VALUES ('00000000-0000-0000-0000-000000000a11', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', '2026-10-01', '2026-11-01', 210000, 0, 210000, '00000000-0000-0000-0000-0000000000a2');
INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a11', 1, 'Consulting', 1, 210000, 210000, 0);
UPDATE invoices SET status = 'issued', number = 'INV-2026-0146', issued_at = now(), issued_by = '00000000-0000-0000-0000-0000000000a2'
 WHERE id = '00000000-0000-0000-0000-000000000a11';

SELECT pg_temp.expect_error('a disabled provider cannot be used', $q$
  INSERT INTO payment_attempts (organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb3', 'PAY-2026-000001', 'idem-key-0001', 50000, 'mobile_money', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('a tax payment needs a declaration', $q$
  INSERT INTO payment_attempts (organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'tax_obligation', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000002', 'idem-key-0002', 50000, 'mobile_money', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('a new attempt starts as created', $q$
  INSERT INTO payment_attempts (organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, status, requested_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000003', 'idem-key-0003', 50000, 'mobile_money', 'pending', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
SELECT pg_temp.expect_error('amount must be positive', $q$
  INSERT INTO payment_attempts (organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000004', 'idem-key-0004', 0, 'mobile_money', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');
INSERT INTO payment_attempts (id, organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-000000000ba1', '00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000010', 'idem-key-0010', 50000, 'mobile_money', '00000000-0000-0000-0000-0000000000a2');
SELECT pg_temp.expect_error('idempotency key is unique per organization', $q$
  INSERT INTO payment_attempts (organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000011', 'idem-key-0010', 50000, 'mobile_money', '00000000-0000-0000-0000-0000000000a2')
$q$, '23505');
SELECT pg_temp.expect_ok('the same key is free in another organization', $q$
  INSERT INTO payment_attempts (organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-00000000000b', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000012', 'idem-key-0010', 50000, 'mobile_money', '00000000-0000-0000-0000-0000000000b1')
$q$);
SELECT pg_temp.expect_error('internal reference is unique', $q$
  INSERT INTO payment_attempts (organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000010', 'idem-key-0013', 50000, 'mobile_money', '00000000-0000-0000-0000-0000000000a2')
$q$, '23505');
SELECT pg_temp.expect_error('amount and identity are immutable', $q$UPDATE payment_attempts SET amount = 1 WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$, '55000');
SELECT pg_temp.expect_error('created cannot jump to succeeded', $q$UPDATE payment_attempts SET status = 'succeeded', provider_reference = 'P1', confirmed_at = now() WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$, '23514');
SELECT pg_temp.expect_ok('attempt becomes pending', $q$UPDATE payment_attempts SET status = 'pending', provider_reference = 'PROV-0001' WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$);
SELECT pg_temp.expect_error('success without proof columns is refused', $q$UPDATE payment_attempts SET status = 'succeeded' WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$, '23514');
SELECT pg_temp.expect_error('success without a verified event is refused', $q$UPDATE payment_attempts SET status = 'succeeded', confirmed_at = now() WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$, '23514');
INSERT INTO payment_events (payment_attempt_id, provider_id, provider_event_id, event_type, reported_status, signature_verified)
  VALUES ('00000000-0000-0000-0000-000000000ba1', '00000000-0000-0000-0000-000000000bb1', 'evt-1', 'payment.succeeded', 'succeeded', false);
SELECT pg_temp.expect_error('an unverified event does not confirm a payment', $q$UPDATE payment_attempts SET status = 'succeeded', confirmed_at = now() WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$, '23514');
SELECT pg_temp.expect_error('provider event id is unique (replayed callback)', $q$
  INSERT INTO payment_events (payment_attempt_id, provider_id, provider_event_id, event_type, reported_status, signature_verified)
  VALUES ('00000000-0000-0000-0000-000000000ba1', '00000000-0000-0000-0000-000000000bb1', 'evt-1', 'payment.succeeded', 'succeeded', true)
$q$, '23505');
SELECT pg_temp.expect_error('event provider must match the attempt', $q$
  INSERT INTO payment_events (payment_attempt_id, provider_id, provider_event_id, event_type, reported_status, signature_verified)
  VALUES ('00000000-0000-0000-0000-000000000ba1', '00000000-0000-0000-0000-000000000bb2', 'evt-x', 'payment.succeeded', 'succeeded', true)
$q$, '23514');
SELECT pg_temp.expect_error('event payload is bounded', $q$
  INSERT INTO payment_events (payment_attempt_id, provider_id, provider_event_id, event_type, payload, signature_verified)
  VALUES ('00000000-0000-0000-0000-000000000ba1', '00000000-0000-0000-0000-000000000bb1', 'evt-big', 'x', jsonb_build_object('blob', repeat(md5(random()::text), 2000)), true)
$q$, '23514');
INSERT INTO payment_events (payment_attempt_id, provider_id, provider_event_id, event_type, reported_status, signature_verified)
  VALUES ('00000000-0000-0000-0000-000000000ba1', '00000000-0000-0000-0000-000000000bb1', 'evt-2', 'payment.succeeded', 'succeeded', true);
SELECT pg_temp.expect_error('receipt before success is refused', $q$
  INSERT INTO payment_receipts (organization_id, payment_attempt_id, receipt_number, amount, currency, is_sandbox)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000ba1', 'RCT-2026-0001', 50000, 'XAF', true)
$q$, '23514');
SELECT pg_temp.expect_ok('verified event confirms the payment', $q$UPDATE payment_attempts SET status = 'succeeded', confirmed_at = now() WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$);
SELECT pg_temp.expect_ok('processing outcome can be recorded on an event', $q$UPDATE payment_events SET processed_at = now() WHERE provider_event_id = 'evt-2'$q$);
SELECT pg_temp.expect_error('event content is immutable', $q$UPDATE payment_events SET reported_status = 'failed' WHERE provider_event_id = 'evt-2'$q$, '55000');
SELECT pg_temp.expect_error('events cannot be deleted', $q$DELETE FROM payment_events$q$, '55000');
SELECT pg_temp.expect_error('provider reference is immutable', $q$UPDATE payment_attempts SET provider_reference = 'OTHER' WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$, '55000');
SELECT pg_temp.expect_error('receipt amount must match', $q$
  INSERT INTO payment_receipts (organization_id, payment_attempt_id, receipt_number, amount, currency, is_sandbox)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000ba1', 'RCT-2026-0001', 49000, 'XAF', true)
$q$, '23514');
SELECT pg_temp.expect_error('receipt must mirror the sandbox flag', $q$
  INSERT INTO payment_receipts (organization_id, payment_attempt_id, receipt_number, amount, currency, is_sandbox)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000ba1', 'RCT-2026-0001', 50000, 'XAF', false)
$q$, '23514');
SELECT pg_temp.expect_ok('receipt', $q$
  INSERT INTO payment_receipts (organization_id, payment_attempt_id, receipt_number, amount, currency, is_sandbox)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000ba1', 'RCT-2026-0001', 50000, 'XAF', true)
$q$);
SELECT pg_temp.expect_error('one receipt per payment', $q$
  INSERT INTO payment_receipts (organization_id, payment_attempt_id, receipt_number, amount, currency, is_sandbox)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000ba1', 'RCT-2026-0002', 50000, 'XAF', true)
$q$, '23505');
SELECT pg_temp.expect_error('receipts are append-only', $q$UPDATE payment_receipts SET amount = 1$q$, '55000');
SELECT pg_temp.expect_error('refund needs a verified refund event', $q$UPDATE payment_attempts SET status = 'refunded' WHERE id = '00000000-0000-0000-0000-000000000ba1'$q$, '23514');

INSERT INTO payment_attempts (id, organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-000000000ba2', '00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000020', 'idem-key-0020', 50000, 'mobile_money', '00000000-0000-0000-0000-0000000000a2');
UPDATE payment_attempts SET status = 'pending', provider_reference = 'PROV-0002' WHERE id = '00000000-0000-0000-0000-000000000ba2';
SELECT pg_temp.expect_ok('provider payment awaiting confirmation', $q$
  INSERT INTO invoice_payments (id, organization_id, invoice_id, amount, paid_on, method, source, status, payment_attempt_id, created_by)
  VALUES ('00000000-0000-0000-0000-000000000b21', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a11', 50000, '2026-10-13', 'mobile_money', 'provider', 'pending_confirmation', '00000000-0000-0000-0000-000000000ba2', '00000000-0000-0000-0000-0000000000a2')
$q$);
SELECT pg_temp.expect_true('pending payments do not reduce the balance', (SELECT balance = 210000 AND pending_amount = 50000 FROM v_invoice_balances WHERE invoice_id = '00000000-0000-0000-0000-000000000a11'));
SELECT pg_temp.expect_error('confirming before the provider confirms is refused', $q$UPDATE invoice_payments SET status = 'confirmed', confirmed_at = now() WHERE id = '00000000-0000-0000-0000-000000000b21'$q$, '23514');
SELECT pg_temp.expect_error('one attempt settles one invoice payment', $q$
  INSERT INTO invoice_payments (organization_id, invoice_id, amount, paid_on, method, source, status, payment_attempt_id, created_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000a11', 50000, '2026-10-13', 'mobile_money', 'provider', 'pending_confirmation', '00000000-0000-0000-0000-000000000ba2', '00000000-0000-0000-0000-0000000000a2')
$q$, '23505');
INSERT INTO payment_events (payment_attempt_id, provider_id, provider_event_id, event_type, reported_status, signature_verified)
  VALUES ('00000000-0000-0000-0000-000000000ba2', '00000000-0000-0000-0000-000000000bb1', 'evt-3', 'payment.succeeded', 'succeeded', true);
UPDATE payment_attempts SET status = 'succeeded', confirmed_at = now() WHERE id = '00000000-0000-0000-0000-000000000ba2';
SELECT pg_temp.expect_ok('payment confirmed once the provider confirmed', $q$UPDATE invoice_payments SET status = 'confirmed', confirmed_at = now() WHERE id = '00000000-0000-0000-0000-000000000b21'$q$);
SELECT pg_temp.expect_true('balance decreases after confirmation', (SELECT balance = 160000 AND display_status = 'partially_paid' FROM v_invoice_balances WHERE invoice_id = '00000000-0000-0000-0000-000000000a11'));

INSERT INTO payment_attempts (id, organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, requested_by)
  VALUES ('00000000-0000-0000-0000-000000000ba3', '00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000030', 'idem-key-0030', 175000, 'mobile_money', '00000000-0000-0000-0000-0000000000a2');
SELECT pg_temp.expect_error('a failed attempt needs a failure date', $q$UPDATE payment_attempts SET status = 'failed' WHERE id = '00000000-0000-0000-0000-000000000ba3'$q$, '23514');
SELECT pg_temp.expect_ok('attempt fails', $q$UPDATE payment_attempts SET status = 'failed', failed_at = now(), status_reason = 'insufficient funds' WHERE id = '00000000-0000-0000-0000-000000000ba3'$q$);
SELECT pg_temp.expect_error('a failed attempt is final', $q$UPDATE payment_attempts SET status = 'pending' WHERE id = '00000000-0000-0000-0000-000000000ba3'$q$, '23514');
SELECT pg_temp.expect_error('expiry needs an expiry date', $q$
  INSERT INTO payment_attempts (organization_id, purpose, provider_id, internal_reference, idempotency_key, amount, method, status, requested_by)
  VALUES ('00000000-0000-0000-0000-00000000000a', 'invoice_collection', '00000000-0000-0000-0000-000000000bb1', 'PAY-2026-000031', 'idem-key-0031', 1000, 'mobile_money', 'expired', '00000000-0000-0000-0000-0000000000a2')
$q$, '23514');

-- ⚠️ 0023 a retiré `payment_providers.integration_connection_id` et le CHECK
-- "enabled real provider needs a connection" a été perdu. Si 0023 ajoute
-- le CHECK équivalent sur `integration_provider_id`, réintroduire ce cas :
--
--   SELECT pg_temp.expect_error('an enabled real provider needs an integration provider', $q$
--     INSERT INTO payment_providers (code, name, kind, is_enabled) VALUES ('momo-x', 'Momo', 'mobile_money', true)
--   $q$, '23514');

ROLLBACK;