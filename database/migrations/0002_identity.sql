-- =============================================================================
-- Migration 0002 : identité, consentements et sessions utilisateur
-- Prérequis : 0001 (types et fonctions de base)
-- Contenu :
--   * comptes utilisateurs sans données fiscales ni comptables
--   * consentements versionnés et preuves de vérification des contacts
--   * défis à durée limitée pour inscription et actions sensibles
--   * sessions avec expiration, révocation et métadonnées de connexion
-- =============================================================================
SET LOCAL search_path = public, extensions;

-- Compte de connexion d'une personne (UC-01). Ne porte aucune donnée fiscale ni comptable.
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 200),
  email text CHECK (email IS NULL OR (email = lower(email) AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  email_verified_at timestamptz,
  phone_e164 text CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified_at timestamptz,
  password_hash text,
  avatar_url text CHECK (avatar_url IS NULL OR avatar_url ~ '^https://'),
  status user_status NOT NULL DEFAULT 'pending_verification',
  locale text NOT NULL DEFAULT 'fr' CHECK (locale IN ('fr','en')),
  failed_login_count integer NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
  locked_until timestamptz,
  last_login_at timestamptz,
  password_changed_at timestamptz,
  anonymized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_contact_required CHECK (email IS NOT NULL OR phone_e164 IS NOT NULL OR status = 'anonymized'),
  CONSTRAINT users_email_verified_needs_email CHECK (email_verified_at IS NULL OR email IS NOT NULL),
  CONSTRAINT users_phone_verified_needs_phone CHECK (phone_verified_at IS NULL OR phone_e164 IS NOT NULL),
  CONSTRAINT users_active_needs_verified_contact CHECK (status <> 'active' OR email_verified_at IS NOT NULL OR phone_verified_at IS NOT NULL),
  CONSTRAINT users_anonymized_is_cleared CHECK (status <> 'anonymized' OR (email IS NULL AND phone_e164 IS NULL AND password_hash IS NULL AND anonymized_at IS NOT NULL))
);
CREATE UNIQUE INDEX users_email_key ON users (email) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX users_phone_key ON users (phone_e164) WHERE phone_e164 IS NOT NULL;
-- BEFORE update : Met à jour updated_at à chaque modification.
CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Preuve des acceptations (conditions d'utilisation, traitement des données) par version de
-- document. Append-only.
CREATE TABLE user_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id),
  consent consent_type NOT NULL,
  document_version text NOT NULL CHECK (char_length(document_version) BETWEEN 1 AND 40),
  accepted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, consent, document_version)
);
-- BEFORE delete or update : Refuse toute modification ou suppression : sert aux tables en ajout
-- seul.
CREATE TRIGGER user_consents_append_only BEFORE UPDATE OR DELETE ON user_consents FOR EACH ROW EXECUTE FUNCTION reject_mutation();

-- Codes de vérification de contact, de récupération de compte et d'actions sensibles (UC-01). Le
-- code n'est stocké que sous forme d'empreinte.
CREATE TABLE verification_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id),
  channel contact_channel NOT NULL,
  target text NOT NULL,
  purpose challenge_purpose NOT NULL,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CONSTRAINT verification_challenges_expiry CHECK (expires_at > created_at),
  CONSTRAINT verification_challenges_attempts CHECK (attempts <= max_attempts)
);
CREATE INDEX verification_challenges_active_idx ON verification_challenges (user_id, purpose, created_at DESC) WHERE consumed_at IS NULL;

-- Sessions ou jetons de rafraîchissement révocables. Alimente aussi l'historique de connexion
-- affiché dans le profil. Hypothèse H-09 (D-017 ouverte).
CREATE TABLE user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id),
  token_hash text NOT NULL UNIQUE,
  ip_address inet,
  user_agent text CHECK (user_agent IS NULL OR char_length(user_agent) <= 512),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revocation_reason text,
  organization_id uuid,
  CONSTRAINT user_sessions_expiry CHECK (expires_at > created_at),
  CONSTRAINT user_sessions_revocation CHECK ((revoked_at IS NULL) = (revocation_reason IS NULL))
);
CREATE INDEX user_sessions_live_idx ON user_sessions (user_id) WHERE revoked_at IS NULL;
CREATE INDEX user_sessions_expiry_idx ON user_sessions (expires_at);
