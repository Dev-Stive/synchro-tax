-- ═══════════════════════════════════════════════════════════════════════════
-- Référentiel de base (idempotent). À rejouer sans risque.
-- Aucune donnée propre à une organisation ni jeu de démonstration.
-- ═══════════════════════════════════════════════════════════════════════════
SET LOCAL search_path = public, extensions;

-- ─── Devises ────────────────────────────────────────────────────────────────
INSERT INTO currencies (code, name, minor_unit, is_enabled) VALUES
  ('XAF', 'Franc CFA (BEAC)', 0, true)
ON CONFLICT (code) DO NOTHING;

-- ─── Capacités d'intégration (catalogue complet) ───────────────────────────
-- Codes alignés sur les adaptateurs (`integration-adapter.ts` + Phase 3.8).
-- Convention : `<domain>.<action>`, où domain ∈ {tax, payment, messaging, fx}.
INSERT INTO integration_capability_types (code, category, description) VALUES
  ('tax.declaration.submit', 'tax',       'Transmettre une déclaration fiscale à une administration'),
  ('tax.declaration.status', 'tax',       'Consulter le statut d''une déclaration transmise'),
  ('tax.attestation.fetch',  'tax',       'Récupérer une attestation fiscale émise par l''administration'),
  ('payment.collect',        'payment',   'Encaisser un paiement auprès d''un prestataire'),
  ('payment.status',         'payment',   'Consulter le statut d''un paiement (reconciliation)'),
  ('payment.disburse',       'payment',   'Effectuer un décaissement (virement sortant)'),
  ('payment.refund',         'payment',   'Rembourser un paiement encaissé'),
  ('messaging.sms.send',     'messaging', 'Envoyer un SMS transactionnel'),
  ('messaging.email.send',   'messaging', 'Envoyer un courriel transactionnel'),
  ('messaging.whatsapp.send','messaging', 'Envoyer un message WhatsApp'),
  ('fx.rates.fetch',         'reference', 'Récupérer les taux de change d''une source externe')
ON CONFLICT (code) DO NOTHING;

-- ─── Annuaire des systèmes externes (avec fiche produit) ───────────────────
-- Les données restent prudentes lorsque la disponibilité d'une API n'est pas
-- confirmée. `short_summary` / `is_public` / `is_featured` / `sort_order`
-- alimentent la boutique d'add-ons (0023).
INSERT INTO integration_providers (
  code, name, kind, country_codes, api_availability, portal_url,
  evidence_note, evidence_urls, verified_on,
  short_summary, is_public, is_featured, sort_order
) VALUES
  -- Administrations fiscales CEMAC
  ('cm_dgi_atom',     'Direction générale des impôts du Cameroun (AToM)', 'tax_administration', ARRAY['CM']::char(2)[], 'reported_unconfirmed', 'https://www.impots.cm/',     'Portail fiscal identifié ; aucune API publique confirmée.',                              ARRAY['https://www.impots.cm/'],     CURRENT_DATE, 'Transmission des déclarations fiscales camerounaises', true,  true,  10),
  ('cm_dgi_portal',   'Portail contribuable DGI Cameroun',               'tax_administration', ARRAY['CM']::char(2)[], 'portal_only',          'https://www.impots.cm/',     'Portail web ; intégration API non confirmée.',                                          ARRAY['https://www.impots.cm/'],     CURRENT_DATE, 'Accès au portail contribuable',                        true,  false, 20),
  ('cm_cnps',         'CNPS Cameroun',                                   'tax_administration', ARRAY['CM']::char(2)[], 'unknown',              NULL,                          'Disponibilité technique à confirmer.',                                                   '{}',                                CURRENT_DATE, 'Cotisations sociales Cameroun',                        false, false, 90),
  ('ga_dgi',          'Direction générale des impôts du Gabon',          'tax_administration', ARRAY['GA']::char(2)[], 'unknown',              NULL,                          'Disponibilité technique à confirmer.',                                                   '{}',                                CURRENT_DATE, 'Fiscalité gabonaise',                                  false, false, 91),
  ('cg_dgi',          'Direction générale des impôts du Congo',          'tax_administration', ARRAY['CG']::char(2)[], 'unknown',              NULL,                          'Disponibilité technique à confirmer.',                                                   '{}',                                CURRENT_DATE, 'Fiscalité congolaise',                                 false, false, 92),
  ('td_dgi',          'Direction générale des impôts du Tchad',          'tax_administration', ARRAY['TD']::char(2)[], 'unknown',              NULL,                          'Disponibilité technique à confirmer.',                                                   '{}',                                CURRENT_DATE, 'Fiscalité tchadienne',                                 false, false, 93),
  ('cf_dgi',          'Direction générale des impôts de Centrafrique',   'tax_administration', ARRAY['CF']::char(2)[], 'unknown',              NULL,                          'Disponibilité technique à confirmer.',                                                   '{}',                                CURRENT_DATE, 'Fiscalité centrafricaine',                             false, false, 94),
  -- Paiements
  ('gimac',           'GIMAC',                                           'payment',            '{}',                   'unknown',              NULL,                          'Disponibilité API à confirmer auprès de l''opérateur.',                                  '{}',                                CURRENT_DATE, 'Réseau interbancaire CEMAC',                           false, false, 80),
  ('campost_mobile',  'Campost Mobile Money',                            'payment',            ARRAY['CM']::char(2)[], 'unknown',              NULL,                          'Disponibilité API à confirmer auprès de l''opérateur.',                                  '{}',                                CURRENT_DATE, 'Mobile money postal',                                  false, false, 81),
  ('mtn_momo_cm',     'MTN Mobile Money Cameroun',                       'payment',            ARRAY['CM']::char(2)[], 'vendor_advertised',    'https://momodeveloper.mtn.com/', 'Portail développeur officiel ; accès et disponibilité régionale à confirmer.',        ARRAY['https://momodeveloper.mtn.com/'], CURRENT_DATE, 'Encaissement mobile money MTN',                        true,  true,  30),
  ('orange_money_cm', 'Orange Money Cameroun',                           'payment',            ARRAY['CM']::char(2)[], 'access_on_request',    'https://developer.orange.com/', 'Accès développeur via inscription et validation opérateur.',                            ARRAY['https://developer.orange.com/'], CURRENT_DATE, 'Encaissement mobile money Orange',                      true,  true,  31),
  -- Messagerie
  ('africas_talking', 'Africa''s Talking',                               'sms',                '{}',                   'public_documented',    'https://developers.africastalking.com/', 'Documentation développeur publique.',                                          ARRAY['https://developers.africastalking.com/'], CURRENT_DATE, 'SMS et voix en Afrique',                              true,  true,  40),
  ('twilio',          'Twilio',                                          'sms',                '{}',                   'public_documented',    'https://www.twilio.com/docs',  'Documentation développeur publique.',                                                    ARRAY['https://www.twilio.com/docs'], CURRENT_DATE, 'SMS international',                                    true,  false, 41),
  ('sendgrid',        'SendGrid',                                        'email',              '{}',                   'public_documented',    'https://docs.sendgrid.com/',   'Documentation développeur publique.',                                                    ARRAY['https://docs.sendgrid.com/'], CURRENT_DATE, 'Courriels transactionnels',                              true,  false, 42)
ON CONFLICT (code) DO NOTHING;

-- ─── Plans tarifaires par défaut (idempotent) ──────────────────────────────
-- Offre "Gratuit" sur les principaux providers publics. Un provider peut avoir
-- plusieurs plans (free, standard, enterprise) — l'admin complète via l'UI.
-- Le prix catalogue affiché est MIN(price_amount) des plans actifs.
INSERT INTO integration_plans (
  provider_id, code, name, description,
  price_amount, price_currency, billing_interval,
  trial_days, included_capabilities, is_active, sort_order
)
SELECT p.id, 'free', 'Gratuit',
       'Offre de base, sans frais, pour démarrer avec ' || p.name,
       0, 'XAF', 'monthly', 0,
       CASE p.code
         WHEN 'mtn_momo_cm'      THEN ARRAY['payment.collect','payment.status']
         WHEN 'orange_money_cm'  THEN ARRAY['payment.collect','payment.status']
         WHEN 'africas_talking'  THEN ARRAY['messaging.sms.send']
         WHEN 'twilio'           THEN ARRAY['messaging.sms.send']
         WHEN 'sendgrid'         THEN ARRAY['messaging.email.send']
         WHEN 'cm_dgi_atom'      THEN ARRAY['tax.declaration.submit','tax.declaration.status']
         ELSE '{}'
       END,
       true, 10
FROM integration_providers p
WHERE p.is_public = true
ON CONFLICT (provider_id, code) DO NOTHING;

-- ─── Permissions (inchangé par 0023) ───────────────────────────────────────
INSERT INTO permissions (code, scope_kind, description) VALUES
  ('organization.read', 'organization', 'Consulter le profil et les paramètres de l''organisation'),
  ('organization.update', 'organization', 'Modifier le profil et les paramètres de l''organisation'),
  ('members.read', 'organization', 'Consulter les membres et leurs accès'),
  ('members.manage', 'organization', 'Inviter, modifier et révoquer des membres'),
  ('accounting.read', 'organization', 'Consulter les opérations comptables'),
  ('accounting.write', 'organization', 'Créer et modifier des brouillons d''opérations'),
  ('accounting.validate', 'organization', 'Valider des opérations'),
  ('accounting.correct', 'organization', 'Corriger ou annuler des opérations validées'),
  ('accounting.close_period', 'organization', 'Clôturer une période comptable'),
  ('parties.read', 'organization', 'Consulter clients et fournisseurs'),
  ('parties.write', 'organization', 'Créer et modifier clients et fournisseurs'),
  ('documents.read', 'organization', 'Consulter les pièces justificatives'),
  ('documents.write', 'organization', 'Déposer et rattacher des pièces justificatives'),
  ('invoices.read', 'organization', 'Consulter devis, factures et avoirs'),
  ('invoices.write', 'organization', 'Créer et modifier des brouillons de factures'),
  ('invoices.issue', 'organization', 'Émettre, envoyer et annuler des factures'),
  ('tax.read', 'organization', 'Consulter obligations et estimations'),
  ('tax.calculate', 'organization', 'Lancer un calcul fiscal'),
  ('declarations.read', 'organization', 'Consulter les dossiers de déclaration'),
  ('declarations.prepare', 'organization', 'Préparer un dossier de déclaration'),
  ('declarations.approve', 'organization', 'Approuver un dossier de déclaration'),
  ('declarations.submit', 'organization', 'Demander la transmission d''une déclaration'),
  ('payments.read', 'organization', 'Consulter les paiements et reçus'),
  ('payments.initiate', 'organization', 'Initier un paiement'),
  ('audit.read', 'organization', 'Consulter le journal d''audit de l''organisation'),
  ('integrations.manage', 'organization', 'Installer, configurer et désinstaller des applications et connecteurs de l''organisation'),
  ('payroll.read', 'organization', 'Consulter le registre du personnel et les paies'),
  ('payroll.write', 'organization', 'Saisir et finaliser les paies'),
  ('platform.manage_users', 'platform', 'Gérer les comptes utilisateurs et leur état'),
  ('platform.manage_references', 'platform', 'Gérer les référentiels non fiscaux'),
  ('platform.validate_rules', 'platform', 'Valider les jeux de règles fiscales'),
  ('platform.handle_support', 'platform', 'Traiter les demandes d''assistance (données masquées)'),
  ('platform.read_audit', 'platform', 'Consulter le journal d''audit de la plateforme'),
  ('platform.manage_anomalies', 'platform', 'Traiter les anomalies signalées'),
  ('platform.manage_integrations', 'platform', 'Configurer les connexions d''intégration'),
  ('platform.review_apps', 'platform', 'Examiner, publier et suspendre les applications du catalogue')
ON CONFLICT (code) DO NOTHING;

INSERT INTO roles (code, label, scope_kind) VALUES
  ('org_owner', 'Propriétaire / représentant', 'organization'),
  ('org_admin', 'Administrateur de l''organisation', 'organization'),
  ('accountant', 'Comptable / mandataire', 'organization'),
  ('preparer', 'Collaborateur préparateur', 'organization'),
  ('approver', 'Approbateur', 'organization'),
  ('viewer', 'Lecture seule', 'organization'),
  ('platform_admin', 'Administrateur GUC', 'platform'),
  ('rules_validator', 'Validateur de règles fiscales', 'platform'),
  ('support_agent', 'Agent de support', 'platform')
ON CONFLICT DO NOTHING;

INSERT INTO api_scopes (code, description, permission_code, is_sensitive)
SELECT v.code, v.description, v.permission_code, v.is_sensitive
FROM (VALUES
  ('read_profile', 'Consulter le profil de l''organisation', 'organization.read', false),
  ('write_profile', 'Modifier le profil de l''organisation', 'organization.update', true),
  ('read_accounting', 'Consulter les opérations comptables', 'accounting.read', false),
  ('write_accounting', 'Créer et modifier des opérations comptables', 'accounting.write', true),
  ('read_invoices', 'Consulter les factures', 'invoices.read', false),
  ('write_invoices', 'Créer et modifier des factures', 'invoices.write', true),
  ('read_tax', 'Consulter les informations fiscales', 'tax.read', false),
  ('read_declarations', 'Consulter les déclarations', 'declarations.read', false),
  ('write_declarations', 'Préparer des déclarations', 'declarations.prepare', true),
  ('read_payments', 'Consulter les paiements', 'payments.read', false),
  ('write_payments', 'Initier des paiements', 'payments.initiate', true),
  ('read_parties', 'Consulter clients et fournisseurs', 'parties.read', false),
  ('write_parties', 'Créer et modifier clients et fournisseurs', 'parties.write', true)
) AS v(code, description, permission_code, is_sensitive)
ON CONFLICT (code) DO NOTHING;

INSERT INTO webhook_topics (code, description, required_scope) VALUES
  ('invoices/issued', 'Une facture a été émise', 'read_invoices'),
  ('invoices/cancelled', 'Une facture a été annulée', 'read_invoices'),
  ('accounting/validated', 'Une écriture comptable a été validée', 'read_accounting'),
  ('declarations/accepted', 'Une déclaration a été acceptée', 'read_declarations'),
  ('app/uninstalled', 'Une application a été désinstallée', 'read_profile')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, p.code FROM roles r JOIN permissions p ON p.scope_kind = 'organization'
WHERE r.code = 'org_owner' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, p.code FROM roles r JOIN permissions p ON p.scope_kind = 'organization' AND p.code NOT IN ('declarations.submit', 'payments.initiate')
WHERE r.code = 'org_admin' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, v.code FROM roles r
JOIN (VALUES
  ('organization.read'), ('accounting.read'), ('accounting.write'), ('accounting.validate'), ('accounting.correct'), ('accounting.close_period'),
  ('parties.read'), ('parties.write'), ('documents.read'), ('documents.write'), ('invoices.read'), ('invoices.write'), ('invoices.issue'),
  ('tax.read'), ('tax.calculate'), ('declarations.read'), ('declarations.prepare'), ('payroll.read'), ('payroll.write')
) AS v(code) ON true
WHERE r.code = 'accountant' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, v.code FROM roles r
JOIN (VALUES
  ('organization.read'), ('accounting.read'), ('accounting.write'), ('parties.read'), ('parties.write'), ('documents.read'), ('documents.write'),
  ('invoices.read'), ('invoices.write'), ('tax.read'), ('tax.calculate'), ('declarations.read'), ('declarations.prepare')
) AS v(code) ON true
WHERE r.code = 'preparer' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, v.code FROM roles r
JOIN (VALUES
  ('organization.read'), ('accounting.read'), ('invoices.read'), ('tax.read'), ('declarations.read'), ('declarations.approve'), ('payments.read')
) AS v(code) ON true
WHERE r.code = 'approver' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, p.code FROM roles r JOIN permissions p ON p.scope_kind = 'organization' AND p.code LIKE '%.read' AND p.code <> 'audit.read'
WHERE r.code = 'viewer' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, v.code FROM roles r
JOIN (VALUES ('platform.manage_users'), ('platform.manage_references'), ('platform.manage_integrations'), ('platform.read_audit'), ('platform.manage_anomalies'), ('platform.review_apps')) AS v(code) ON true
WHERE r.code = 'platform_admin' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, 'platform.validate_rules' FROM roles r WHERE r.code = 'rules_validator' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, 'platform.handle_support' FROM roles r WHERE r.code = 'support_agent' AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

-- ─── Transitions d'état (inchangé par 0023) ────────────────────────────────
INSERT INTO state_transitions (entity, from_state, to_state) VALUES
  ('accounting_entry', 'draft', 'validated'),
  ('accounting_entry', 'draft', 'cancelled'),
  ('accounting_entry', 'validated', 'corrected'),
  ('accounting_entry', 'validated', 'cancelled'),
  ('invoice', 'draft', 'issued'),
  ('invoice', 'draft', 'cancelled'),
  ('invoice', 'issued', 'cancelled'),
  ('invoice_payment', 'pending_confirmation', 'confirmed'),
  ('invoice_payment', 'pending_confirmation', 'failed'),
  ('invoice_payment', 'confirmed', 'reversed'),
  ('payment_attempt', 'created', 'pending'),
  ('payment_attempt', 'created', 'failed'),
  ('payment_attempt', 'created', 'expired'),
  ('payment_attempt', 'pending', 'succeeded'),
  ('payment_attempt', 'pending', 'failed'),
  ('payment_attempt', 'pending', 'expired'),
  ('payment_attempt', 'succeeded', 'refunded'),
  ('declaration_case', 'draft', 'prepared'),
  ('declaration_case', 'draft', 'cancelled'),
  ('declaration_case', 'prepared', 'draft'),
  ('declaration_case', 'prepared', 'awaiting_review'),
  ('declaration_case', 'prepared', 'ready'),
  ('declaration_case', 'prepared', 'cancelled'),
  ('declaration_case', 'awaiting_review', 'ready'),
  ('declaration_case', 'awaiting_review', 'draft'),
  ('declaration_case', 'ready', 'submitting'),
  ('declaration_case', 'ready', 'draft'),
  ('declaration_case', 'submitting', 'submitted'),
  ('declaration_case', 'submitting', 'error'),
  ('declaration_case', 'submitted', 'accepted'),
  ('declaration_case', 'submitted', 'rejected'),
  ('declaration_case', 'submitted', 'error'),
  ('declaration_case', 'rejected', 'draft'),
  ('declaration_case', 'error', 'submitting'),
  ('declaration_case', 'error', 'draft'),
  ('tax_rule_set', 'draft', 'in_validation'),
  ('tax_rule_set', 'in_validation', 'draft'),
  ('tax_rule_set', 'in_validation', 'validated'),
  ('tax_rule_set', 'validated', 'retired'),
  ('organization_verification', 'to_complete', 'in_verification'),
  ('organization_verification', 'in_verification', 'verified'),
  ('organization_verification', 'in_verification', 'to_correct'),
  ('organization_verification', 'to_correct', 'in_verification'),
  ('organization_verification', 'verified', 'in_verification'),
  ('organization_verification', 'to_complete', 'suspended'),
  ('organization_verification', 'in_verification', 'suspended'),
  ('organization_verification', 'to_correct', 'suspended'),
  ('organization_verification', 'verified', 'suspended'),
  ('organization_verification', 'suspended', 'in_verification'),
  ('support_ticket', 'open', 'waiting_user'),
  ('support_ticket', 'open', 'resolved'),
  ('support_ticket', 'waiting_user', 'open'),
  ('support_ticket', 'waiting_user', 'resolved'),
  ('support_ticket', 'resolved', 'open')
ON CONFLICT DO NOTHING;