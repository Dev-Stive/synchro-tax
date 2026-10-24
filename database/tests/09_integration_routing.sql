\set ON_ERROR_STOP on
BEGIN;
\o /dev/null
\ir _helpers.sql
\ir _fixtures.sql

SELECT pg_temp.expect_true('the catalog lists the known systems', (SELECT count(*) FROM integration_providers) >= 14);
SELECT pg_temp.expect_true('the Cameroon tax API is recorded as unconfirmed, never as available', (SELECT api_availability = 'reported_unconfirmed' FROM integration_providers WHERE code = 'cm_dgi_atom'));
SELECT pg_temp.expect_true('every claimed availability cites at least one source', NOT EXISTS (SELECT 1 FROM integration_providers WHERE api_availability <> 'unknown' AND cardinality(evidence_urls) = 0));
SELECT pg_temp.expect_true('unknown systems are recorded as unknown', (SELECT count(*) FROM integration_providers WHERE api_availability = 'unknown') >= 2);
SELECT pg_temp.expect_error('a claim without evidence is refused', $q$INSERT INTO integration_providers (code, name, kind, api_availability, evidence_note, verified_on) VALUES ('claim', 'Claim', 'payment', 'portal_only', 'sans source', CURRENT_DATE)$q$, '23514');
SELECT pg_temp.expect_ok('an unknown system needs no evidence', $q$INSERT INTO integration_providers (code, name, kind, evidence_note, verified_on) VALUES ('nothing_known', 'Nothing known', 'payment', 'aucune source trouvée', CURRENT_DATE)$q$);
SELECT pg_temp.expect_error('provider URLs must be https', $q$INSERT INTO integration_providers (code, name, kind, docs_url, evidence_note, verified_on) VALUES ('http_doc', 'X', 'payment', 'http://example.test', 'x', CURRENT_DATE)$q$, '23514');

-- La route de repli manuelle est configurée par défaut pour la capacité.
INSERT INTO integration_routes (capability_code, priority, fallback_kind)
VALUES ('tax.declaration.submit', 100, 'manual');

INSERT INTO integration_connections (id, code, kind, environment, name, is_enabled, access_confirmed, evidence_reference, country_code) VALUES
  ('00000000-0000-0000-0000-000000000cd1', 'dgi-cm-prod', 'tax_administration', 'production', 'DGI production', true, true, 'accord-2026-01', 'CM');
INSERT INTO integration_connections (id, code, kind, environment, name) VALUES
  ('00000000-0000-0000-0000-000000000cd2', 'dgi-cm-sandbox', 'tax_administration', 'sandbox', 'DGI test'),
  ('00000000-0000-0000-0000-000000000cd3', 'dgi-unconfirmed', 'tax_administration', 'production', 'DGI non confirmée');
INSERT INTO integration_connections (id, code, kind, environment, name, organization_id, is_enabled, access_confirmed, evidence_reference) VALUES
  ('00000000-0000-0000-0000-000000000cd4', 'dgi-org-a', 'tax_administration', 'production', 'Jeton propre de l''organisation A', '00000000-0000-0000-0000-00000000000a', true, true, 'jeton-contribuable-a');

SELECT pg_temp.expect_error('a live capability needs a confirmed production connection', $q$INSERT INTO integration_capabilities (connection_id, capability_code, mode, is_enabled) VALUES ('00000000-0000-0000-0000-000000000cd3', 'tax.declaration.submit', 'live', true)$q$, '23514');
SELECT pg_temp.expect_error('sandbox mode needs a sandbox connection', $q$INSERT INTO integration_capabilities (connection_id, capability_code, mode, is_enabled) VALUES ('00000000-0000-0000-0000-000000000cd1', 'tax.declaration.status', 'sandbox', true)$q$, '23514');
SELECT pg_temp.expect_error('an enabled capability cannot be disabled mode', $q$INSERT INTO integration_capabilities (connection_id, capability_code, mode, is_enabled) VALUES ('00000000-0000-0000-0000-000000000cd2', 'tax.declaration.status', 'disabled', true)$q$, '23514');
SELECT pg_temp.expect_error('unknown capability types are refused', $q$INSERT INTO integration_capabilities (connection_id, capability_code) VALUES ('00000000-0000-0000-0000-000000000cd2', 'tax.unknown.thing')$q$, '23503');
INSERT INTO integration_capabilities (id, connection_id, capability_code, mode, is_enabled, breaker_threshold, breaker_cooldown_seconds) VALUES
  ('00000000-0000-0000-0000-000000000ca5', '00000000-0000-0000-0000-000000000cd1', 'tax.declaration.submit', 'live', true, 3, 60),
  ('00000000-0000-0000-0000-000000000ca6', '00000000-0000-0000-0000-000000000cd2', 'tax.declaration.submit', 'sandbox', true, 3, 60),
  ('00000000-0000-0000-0000-000000000ca7', '00000000-0000-0000-0000-000000000cd4', 'tax.declaration.submit', 'live', true, 3, 60);

SELECT pg_temp.expect_true('without a route only the manual fallback is offered', (SELECT count(*) = 1 AND bool_and(fallback_kind = 'manual') FROM resolve_integration_route('00000000-0000-0000-0000-00000000000a', 'tax.declaration.submit')));
SELECT pg_temp.expect_error('a route is either a connection or a fallback', $q$INSERT INTO integration_routes (capability_code, priority, capability_id, fallback_kind) VALUES ('tax.declaration.submit', 2, '00000000-0000-0000-0000-000000000ca5', 'manual')$q$, '23514');
SELECT pg_temp.expect_error('a route needs one or the other', $q$INSERT INTO integration_routes (capability_code, priority) VALUES ('tax.declaration.submit', 3)$q$, '23514');
SELECT pg_temp.expect_error('a route cannot mix organization and country scopes', $q$INSERT INTO integration_routes (capability_code, priority, country_code, organization_id, fallback_kind) VALUES ('tax.declaration.submit', 4, 'CM', '00000000-0000-0000-0000-00000000000a', 'queue')$q$, '23514');
SELECT pg_temp.expect_error('the capability type of a route must match its capability', $q$INSERT INTO integration_routes (capability_code, country_code, priority, capability_id) VALUES ('tax.declaration.status', 'CM', 1, '00000000-0000-0000-0000-000000000ca5')$q$, '23514');
SELECT pg_temp.expect_error('a connection owned by an organization is not routable for another', $q$INSERT INTO integration_routes (capability_code, organization_id, priority, capability_id) VALUES ('tax.declaration.submit', '00000000-0000-0000-0000-00000000000b', 1, '00000000-0000-0000-0000-000000000ca7')$q$, '23514');
SELECT pg_temp.expect_error('a platform connection can be routed per country but an owned one cannot be global', $q$INSERT INTO integration_routes (capability_code, priority, capability_id) VALUES ('tax.declaration.submit', 1, '00000000-0000-0000-0000-000000000ca7')$q$, '23514');
SELECT pg_temp.expect_error('two routes cannot share a rank in a scope', $q$INSERT INTO integration_routes (capability_code, priority, fallback_kind) VALUES ('tax.declaration.submit', 100, 'queue')$q$, '23505');

INSERT INTO integration_routes (id, capability_code, country_code, priority, capability_id) VALUES ('00000000-0000-0000-0000-000000000d51', 'tax.declaration.submit', 'CM', 1, '00000000-0000-0000-0000-000000000ca5');
INSERT INTO integration_routes (id, capability_code, country_code, priority, capability_id) VALUES ('00000000-0000-0000-0000-000000000d52', 'tax.declaration.submit', 'CM', 2, '00000000-0000-0000-0000-000000000ca6');
INSERT INTO integration_routes (id, capability_code, organization_id, priority, capability_id) VALUES ('00000000-0000-0000-0000-000000000d53', 'tax.declaration.submit', '00000000-0000-0000-0000-00000000000a', 1, '00000000-0000-0000-0000-000000000ca7');

SELECT pg_temp.expect_true('the organization route comes first, then the country route, then the fallback', (
  SELECT string_agg(COALESCE(capability_id::text, fallback_kind), ',' ORDER BY step) FROM resolve_integration_route('00000000-0000-0000-0000-00000000000a', 'tax.declaration.submit')
) = '00000000-0000-0000-0000-000000000ca7,00000000-0000-0000-0000-000000000ca5,manual');
SELECT pg_temp.expect_true('another organization sees only the country route and the fallback', (
  SELECT string_agg(COALESCE(capability_id::text, fallback_kind), ',' ORDER BY step) FROM resolve_integration_route('00000000-0000-0000-0000-00000000000b', 'tax.declaration.submit')
) = '00000000-0000-0000-0000-000000000ca5,manual');
SELECT pg_temp.expect_true('the sandbox is offered only on request', (
  SELECT string_agg(COALESCE(capability_id::text, fallback_kind), ',' ORDER BY step) FROM resolve_integration_route('00000000-0000-0000-0000-00000000000b', 'tax.declaration.submit', true)
) = '00000000-0000-0000-0000-000000000ca5,00000000-0000-0000-0000-000000000ca6,manual');
SELECT pg_temp.expect_true('a country route does not apply to another country', NOT EXISTS (
  SELECT 1 FROM resolve_integration_route('00000000-0000-0000-0000-00000000000b', 'tax.declaration.submit') WHERE capability_id = '00000000-0000-0000-0000-000000000ca7'));

SELECT record_integration_result('00000000-0000-0000-0000-000000000ca5', false, 'timeout');
SELECT record_integration_result('00000000-0000-0000-0000-000000000ca5', false, 'timeout');
SELECT pg_temp.expect_true('two failures do not open the circuit', (SELECT state = 'closed' AND consecutive_failures = 2 FROM integration_health WHERE capability_id = '00000000-0000-0000-0000-000000000ca5'));
SELECT pg_temp.expect_true('the third failure opens the circuit', record_integration_result('00000000-0000-0000-0000-000000000ca5', false, 'timeout') = 'open');
SELECT pg_temp.expect_true('an open circuit is skipped and the fallback takes over', (
  SELECT string_agg(COALESCE(capability_id::text, fallback_kind), ',' ORDER BY step) FROM resolve_integration_route('00000000-0000-0000-0000-00000000000b', 'tax.declaration.submit')
) = 'manual');
UPDATE integration_health SET next_probe_at = now() - interval '1 second' WHERE capability_id = '00000000-0000-0000-0000-000000000ca5';
SELECT pg_temp.expect_true('after the cooldown the capability is probed again', (
  SELECT string_agg(COALESCE(capability_id::text, fallback_kind), ',' ORDER BY step) FROM resolve_integration_route('00000000-0000-0000-0000-00000000000b', 'tax.declaration.submit')
) = '00000000-0000-0000-0000-000000000ca5,manual');
SELECT pg_temp.expect_true('a failed probe reopens the circuit', record_integration_result('00000000-0000-0000-0000-000000000ca5', false, 'timeout') = 'open');
UPDATE integration_health SET next_probe_at = now() - interval '1 second' WHERE capability_id = '00000000-0000-0000-0000-000000000ca5';
SELECT pg_temp.expect_true('a successful probe closes the circuit', record_integration_result('00000000-0000-0000-0000-000000000ca5', true) = 'closed');
SELECT pg_temp.expect_true('the failure counter is reset', (SELECT consecutive_failures = 0 AND opened_at IS NULL FROM integration_health WHERE capability_id = '00000000-0000-0000-0000-000000000ca5'));
SELECT pg_temp.expect_error('an open circuit must schedule its probe', $q$UPDATE integration_health SET state = 'open', next_probe_at = NULL WHERE capability_id = '00000000-0000-0000-0000-000000000ca5'$q$, '23514');

INSERT INTO integration_inbound_events (connection_id, provider_event_id, event_type, signature_verified, payload) VALUES ('00000000-0000-0000-0000-000000000cd1', 'evt-in-1', 'declaration.accepted', true, '{"reference":"X"}');
SELECT pg_temp.expect_error('a replayed inbound event is ignored', $q$INSERT INTO integration_inbound_events (connection_id, provider_event_id, event_type, signature_verified) VALUES ('00000000-0000-0000-0000-000000000cd1', 'evt-in-1', 'declaration.accepted', true)$q$, '23505');
SELECT pg_temp.expect_ok('the processing outcome can be noted', $q$UPDATE integration_inbound_events SET processed_at = now() WHERE provider_event_id = 'evt-in-1'$q$);
SELECT pg_temp.expect_error('the content of an inbound event is immutable', $q$UPDATE integration_inbound_events SET payload = '{}' WHERE provider_event_id = 'evt-in-1'$q$, '55000');
SELECT pg_temp.expect_error('inbound events cannot be deleted', $q$DELETE FROM integration_inbound_events$q$, '55000');
SELECT pg_temp.expect_ok('an exchange records its route step and fallback reason', $q$INSERT INTO integration_exchanges (connection_id, direction, operation, capability_code, route_step, attempt_no, fallback_reason, http_status) VALUES ('00000000-0000-0000-0000-000000000cd1', 'outbound', 'submit_declaration', 'tax.declaration.submit', 2, 1, 'circuit open on step 1', 503)$q$);

ROLLBACK;
