\set ON_ERROR_STOP on
BEGIN;
\o /dev/null
\ir _helpers.sql
\ir _fixtures.sql

-- ─── Catalogues de base ──────────────────────────────────────────────
SELECT pg_temp.expect_true('api_scopes table exists',
  EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name='api_scopes'));
SELECT pg_temp.expect_true('app_listings table exists',
  EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name='app_listings'));

-- ─── Création d'une application publiée ─────────────────────────────
INSERT INTO app_listings (id, code, name, kind, visibility, developer_name, summary, homepage_url, integration_provider_id, created_by)
VALUES ('00000000-0000-0000-0000-0000000000aa', 'test-app', 'Test App', 'connector', 'public', 'Éditeur Test', 'Résumé', 'https://test-app.example', (SELECT id FROM integration_providers WHERE code = 'cm_dgi_atom'), '00000000-0000-0000-0000-0000000000a1');

SELECT pg_temp.expect_error('une app ne peut pas être publiée sans politique de confidentialité',
  $q$UPDATE app_listings SET status = 'in_review' WHERE id = '00000000-0000-0000-0000-0000000000aa'$q$, '23514');

UPDATE app_listings SET privacy_policy_url = 'https://test-app.example/privacy' WHERE id = '00000000-0000-0000-0000-0000000000aa';
UPDATE app_listings SET status = 'in_review' WHERE id = '00000000-0000-0000-0000-0000000000aa';
SELECT pg_temp.expect_ok('publication possible une fois les URLs renseignées',
  $q$UPDATE app_listings SET status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000000c1', reviewed_at = now() WHERE id = '00000000-0000-0000-0000-0000000000aa'$q$);

-- ─── Versions : unicité + immuabilité ───────────────────────────────
INSERT INTO app_versions (id, app_id, version, requested_scopes, webhook_topics, redirect_urls)
VALUES ('00000000-0000-0000-0000-0000000000ab', '00000000-0000-0000-0000-0000000000aa', '1.0.0', '{read_profile,read_invoices}', '{invoices/issued}', '{https://test-app.example/callback}');

SELECT pg_temp.expect_error('version unique par app',
  $q$INSERT INTO app_versions (app_id, version, redirect_urls) VALUES ('00000000-0000-0000-0000-0000000000aa', '1.0.0', '{https://test-app.example/cb2}')$q$, '23505');

SELECT pg_temp.expect_error('redirect_urls doivent être HTTPS',
  $q$INSERT INTO app_versions (app_id, version, redirect_urls) VALUES ('00000000-0000-0000-0000-0000000000aa', '1.0.1', '{http://test-app.example/cb}')$q$, '23514');

SELECT pg_temp.expect_ok('publication de la version',
  $q$UPDATE app_versions SET status = 'published', published_at = now() WHERE id = '00000000-0000-0000-0000-0000000000ab'$q$);

SELECT pg_temp.expect_error('une version publiée est immuable',
  $q$UPDATE app_versions SET version = '9.9.9' WHERE id = '00000000-0000-0000-0000-0000000000ab'$q$, '55000');

-- ─── Credentials OAuth ─────────────────────────────────────────────
INSERT INTO app_credentials (id, app_id, client_id, client_secret_hash)
VALUES ('00000000-0000-0000-0000-0000000000ac', '00000000-0000-0000-0000-0000000000aa', 'client_abc_123456', 'sha256$deadbeef');

SELECT pg_temp.expect_error('client_id unique',
  $q$INSERT INTO app_credentials (app_id, client_id, client_secret_hash) VALUES ('00000000-0000-0000-0000-0000000000aa', 'client_abc_123456', 'sha256$x')$q$, '23505');

-- ─── Installations ─────────────────────────────────────────────────
INSERT INTO app_installations (id, organization_id, app_id, app_version_id, installed_by, granted_scopes, status, activated_at)
VALUES ('00000000-0000-0000-0000-0000000000ad', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000ab', '00000000-0000-0000-0000-0000000000a1', '{read_profile,read_invoices}', 'active', now());

SELECT pg_temp.expect_error('une installation vivante par (org, app)',
  $q$INSERT INTO app_installations (organization_id, app_id, app_version_id, installed_by, granted_scopes, status, activated_at) VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000ab', '00000000-0000-0000-0000-0000000000a1', '{}', 'active', now())$q$, '23505');

SELECT pg_temp.expect_true('historique de l''installation enregistré',
  EXISTS (SELECT 1 FROM app_installation_events WHERE installation_id = '00000000-0000-0000-0000-0000000000ad'));

-- ─── Jetons d'accès ────────────────────────────────────────────────
INSERT INTO app_access_tokens (id, installation_id, organization_id, kind, token_hash, token_prefix, scopes)
VALUES ('00000000-0000-0000-0000-0000000000ae', '00000000-0000-0000-0000-0000000000ad', '00000000-0000-0000-0000-00000000000a', 'offline', 'sha256$tok1', 'abc123', '{read_profile}');

SELECT pg_temp.expect_error('un jeton n''excède pas les scopes accordés',
  $q$INSERT INTO app_access_tokens (installation_id, organization_id, kind, token_hash, token_prefix, scopes) VALUES ('00000000-0000-0000-0000-0000000000ad', '00000000-0000-0000-0000-00000000000a', 'offline', 'sha256$tok2', 'def456', ARRAY['write_profile']::text[])$q$, '23514');

-- ─── Codes OAuth PKCE ──────────────────────────────────────────────
INSERT INTO oauth_authorization_codes (id, app_id, organization_id, user_id, code_hash, redirect_uri, scopes, code_challenge, code_challenge_method, expires_at)
VALUES ('00000000-0000-0000-0000-0000000000af', '00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'sha256$code1', 'https://test-app.example/callback', '{read_profile}', repeat('c', 43), 'S256', now() + interval '10 minutes');

SELECT pg_temp.expect_error('seul S256 est accepté',
  $q$INSERT INTO oauth_authorization_codes (app_id, organization_id, user_id, code_hash, redirect_uri, scopes, code_challenge, code_challenge_method, expires_at) VALUES ('00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'sha256$code2', 'https://test-app.example/callback', '{read_profile}', repeat('d', 43), 'plain', now() + interval '10 minutes')$q$, '23514');

SELECT pg_temp.expect_error('expiration ≤ 10 minutes',
  $q$INSERT INTO oauth_authorization_codes (app_id, organization_id, user_id, code_hash, redirect_uri, scopes, code_challenge, code_challenge_method, expires_at) VALUES ('00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'sha256$code3', 'https://test-app.example/callback', '{read_profile}', repeat('e', 43), 'S256', now() + interval '11 minutes')$q$, '23514');

-- ─── Webhooks ──────────────────────────────────────────────────────
SELECT pg_temp.expect_true('webhook_topics catalogue chargé',
  (SELECT count(*) FROM webhook_topics) >= 5);

SELECT pg_temp.expect_error('endpoint webhook doit être HTTPS public',
  $q$INSERT INTO webhook_subscriptions (organization_id, installation_id, topic, endpoint_url, secret_reference) VALUES ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000ad', 'invoices/issued', 'http://insecure.example/hook', 'vault://test/webhook')$q$, '23514');

INSERT INTO webhook_subscriptions (id, organization_id, installation_id, topic, endpoint_url, secret_reference)
VALUES ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000ad', 'invoices/issued', 'https://test-app.example/hook', 'vault://test/webhook');

SELECT pg_temp.expect_ok('publish_domain_event crée une livraison',
  $q$SELECT publish_domain_event('00000000-0000-0000-0000-00000000000a', 'invoices/issued', 'invoice', '00000000-0000-0000-0000-0000000000aa', '{}'::jsonb)$q$);

SELECT pg_temp.expect_error('le contenu d''une livraison est immuable',
  $q$UPDATE webhook_deliveries SET payload = '{"hacked":true}' WHERE subscription_id = '00000000-0000-0000-0000-0000000000b1'$q$, '55000');

-- ─── Métachamps ────────────────────────────────────────────────────
INSERT INTO metafield_definitions (id, owner_type, namespace, key, name, value_type, access)
VALUES ('00000000-0000-0000-0000-0000000000b2', 'organization', 'guc', 'custom_tag', 'Étiquette personnalisée', 'single_line_text', 'private');

SELECT pg_temp.expect_error('type de valeur contrôlé',
  $q$INSERT INTO metafield_values (definition_id, owner_id, organization_id, value) VALUES ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', '123'::jsonb)$q$, '23514');

SELECT pg_temp.expect_error('métachamp sur ressource inexistante refusé',
  $q$INSERT INTO metafield_values (definition_id, owner_id, organization_id, value) VALUES ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000009999', '00000000-0000-0000-0000-00000000000a', '"ok"'::jsonb)$q$, '23503');

-- ─── Abonnements ───────────────────────────────────────────────────
INSERT INTO app_plans (id, app_id, code, name, amount, currency, billing_interval)
VALUES ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000aa', 'basic', 'Basic', 5000, 'XAF', 'monthly');

SELECT pg_temp.expect_ok('abonnement actif possible',
  $q$INSERT INTO app_subscriptions (installation_id, organization_id, app_id, plan_id, status, started_at, current_period_end) VALUES ('00000000-0000-0000-0000-0000000000ad', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000b3', 'active', now(), now() + interval '30 days')$q$);

SELECT pg_temp.expect_error('un seul abonnement actif par installation',
  $q$INSERT INTO app_subscriptions (installation_id, organization_id, app_id, plan_id, status, started_at, current_period_end) VALUES ('00000000-0000-0000-0000-0000000000ad', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000b3', 'active', now(), now() + interval '60 days')$q$, '23505');

-- ─── Désinstallation ──────────────────────────────────────────────
SELECT pg_temp.expect_ok('désinstallation propre',
  $q$UPDATE app_installations SET status = 'uninstalled', uninstalled_at = now(), uninstalled_by = '00000000-0000-0000-0000-0000000000a1' WHERE id = '00000000-0000-0000-0000-0000000000ad'$q$);

SELECT pg_temp.expect_true('jetons révoqués à la désinstallation',
  (SELECT count(*) FROM app_access_tokens WHERE installation_id = '00000000-0000-0000-0000-0000000000ad' AND revoked_at IS NOT NULL) >= 1);

ROLLBACK;
