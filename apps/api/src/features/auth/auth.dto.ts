/**
 * Rôle : DTOs partagés par TOUS les contrôleurs HTTP de `features/auth/`.
 * Centralise :
 *   - les regexes canoniques (email, E.164, code 6 chiffres, recovery,
 *     locale ISO 639, slug d'organisation) ;
 *   - les schémas Zod des bodies de la façade publique `/v1/auth/*` ;
 *   - les classes class-validator (uniquement pour OpenAPI) ;
 *   - les types inférés (`z.infer<>`) utilisés dans les use-cases ;
 *   - les schémas de réponse (pour `@ApiResponse`).
 *
 * ⚠️ **Flow MFA 2 étapes (V1)** — `POST /v1/auth/login` valide UNIQUEMENT
 *    le mot de passe. Si un TOTP est enrôlé, le serveur renvoie
 *    401 `auth.mfa_required` avec un `challengeToken` (HMAC signé,
 *    TTL 5 min). Le client appelle ensuite
 *    `POST /v1/auth/mfa/challenge` avec ce token + `totpCode` OU
 *    `recoveryCode`. **Aucune re-validation du mot de passe**.
 *
 * ⚠️ **Périmètre strict** — ce fichier ne contient QUE les DTOs de la
 *    façade publique `/v1/auth/*` (login, register, verify-contact,
 *    password-reset, mfa/challenge, refresh, logout). Les DTOs **internes**
 *    aux services restent dans leurs dossiers respectifs :
 *      - `verification-challenges/verification-challenges.dto.ts`
 *        → schémas internes du service (create/verify internes) ;
 *      - `ussd-sessions/ussd-sessions.dto.ts`
 *        → schémas du webhook + machine à états USSD ;
 *      - `mfa-factors/mfa-factors.dto.ts`
 *        → schémas self-service `/v1/me/mfa/factors` ;
 *      - `mfa-recovery-codes/mfa-recovery-codes.dto.ts`
 *        → schémas self-service `/v1/me/mfa/recovery-codes` ;
 *      - `devices/devices.dto.ts` → `/v1/me/devices` ;
 *      - `sessions/sessions.dto.ts` → `/v1/me/sessions`.
 *
 * ⚠️ **Aucune logique métier** — uniquement des contraintes de forme.
 *    Les décisions (verrouillage, anti-énumération, MFA requis, etc.)
 *    vivent dans les use-cases.
 *
 * ⚠️ **`type` explicite sur les champs OpenAPI nullables et complexes** —
 *    `@nestjs/swagger` ne sait pas inférer `string | null` (produit
 *    `Record<string, never>` après génération) ni un type complexe
 *    (classe) sans `type: () => X`. Tous les champs `string | null` de ce
 *    fichier portent `type: String`, et tous les champs de type classe
 *    (`UserResponse`, `SessionResponseDto`, `OrganizationContextDto`)
 *    portent `type: () => X` — sinon `openapi-typescript` génère
 *    `Record<string, never>` côté `@workspace/contracts`.
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité) ;
 *   - `@nestjs/swagger` (`ApiProperty` — OpenAPI) ;
 *   - `class-validator` (documentation OpenAPI uniquement) ;
 *   - `class-transformer` (`@Type` pour `ValidateNested`).
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * À respecter :
 *   - **Zod est la source de vérité** — les classes class-validator ne
 *     servent qu'à documenter OpenAPI. Le `ZodValidationPipe` valide
 *     réellement avec Zod.
 *   - Les corps sont en `.strict()` — un champ inconnu → 400.
 *   - `email` toujours normalisé `.toLowerCase().trim()`.
 *   - `phoneE164` toujours validé contre E.164 (`+[1-9][0-9]{7,14}`).
 *   - `code` / `totpCode` : exactement 6 chiffres, jamais de string vide.
 *   - `acceptedConsents` : exactement **2** entrées (les 2 types
 *     obligatoires), jamais dupliquées.
 *   - Ne JAMAIS exposer `passwordHash`, `token`, `secret`,
 *     `secretReference`, `challengeToken` (sauf dans `MfaRequiredResponse`
 *     où c'est le seul canal).
 *
 * Migrations d'origine : 0002_identity, 0003_organizations_access,
 *   0019_channels_security, 0024_organization_marketplace
 */

import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';
import { SessionResponseDto } from './sessions/sessions.dto';
import { UserResponse } from './users/users.dto';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES (regexes + énumérations)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Regex email canonique — alignée sur `users_email_check` (migration
 * 0001). Refuse les espaces, exige un point dans le domaine.
 *
 * ⚠️ Le serveur normalise en `toLowerCase()` AVANT la validation —
 *    un email `Amina@Example.CM` devient `amina@example.cm`.
 *
 * @example
 *   /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test('amina@example.cm') // true
 *   /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test('amina@example')    // false
 */
export const AUTH_EMAIL_REGEX: RegExp = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Regex téléphone E.164 — alignée sur `users_phone_e164_check`.
 * `+` obligatoire, premier chiffre 1–9, longueur totale 8 à 15.
 *
 * ⚠️ Pas d'espaces ni de tirets — l'UI normalise avant soumission.
 *
 * @example
 *   /^\+[1-9][0-9]{7,14}$/.test('+237655000000') // true
 *   /^\+[1-9][0-9]{7,14}$/.test('655000000')     // false (pas de +)
 */
export const AUTH_PHONE_E164_REGEX: RegExp = /^\+[1-9][0-9]{7,14}$/;

/**
 * Regex code locale ISO 639 — alignée sur `locales_code_check`
 * (2 à 3 lettres minuscules).
 *
 * @example
 *   /^[a-z]{2,3}$/.test('fr') // true
 *   /^[a-z]{2,3}$/.test('FR') // false (majuscules interdites)
 */
export const AUTH_LOCALE_REGEX: RegExp = /^[a-z]{2,3}$/;

/**
 * Regex code de vérification à 6 chiffres — format SMS/email
 * universel. Aligné sur `verification_challenges` (6 chiffres
 * imposés par l'UI).
 *
 * @example
 *   /^[0-9]{6}$/.test('482913') // true
 *   /^[0-9]{6}$/.test('48291')  // false (5 chiffres)
 */
export const AUTH_CODE_6_DIGITS_REGEX: RegExp = /^[0-9]{6}$/;

/**
 * Regex code de secours MFA — format `XXXXX-XXXXX`.
 *
 * Alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (29 caractères, sans
 * `0/O/1/I/L` pour éviter les erreurs de saisie). Aligné sur
 * `mfa-recovery-codes/mfa-recovery-codes.dto.ts`.
 *
 * @example
 *   /^[A-HJ-KM-NP-Z2-9]{5}-[A-HJ-KM-NP-Z2-9]{5}$/i.test('A1B2C-3D4E5') // true
 *   /^[A-HJ-KM-NP-Z2-9]{5}-[A-HJ-KM-NP-Z2-9]{5}$/i.test('A1B2C-3D4E')  // false
 */
export const AUTH_RECOVERY_CODE_REGEX: RegExp =
  /^[A-HJ-KM-NP-Z2-9]{5}-[A-HJ-KM-NP-Z2-9]{5}$/i;

/**
 * Slug d'organisation — même format que `organizations.slug`
 * (migration 0024). Utilisé dans les routes `/v1/auth/login/:slug` et
 * `/v1/auth/register/:slug`.
 *
 * ⚠️ Le slug est validé côté serveur (`ZodValidationPipe` sur le path
 *    param) : un slug inconnu ou non publié retourne 404
 *    `marketplace.organization_not_found`.
 */
const ORG_SLUG_REGEX: RegExp = /^[a-z0-9][a-z0-9-]{1,60}[a-z0-9]$/;

/**
 * Types de consentement — alignés sur `CREATE TYPE consent_type`
 * (migration 0001). Les 2 doivent être acceptés à l'inscription.
 *
 * ⚠️ Ne JAMAIS retirer un type — les consentements existants en DB
 *    seraient orphelins (contrainte FK sur `user_consents.consent`).
 */
export const CONSENT_TYPES: readonly [
  'terms_of_use',
  'personal_data_processing',
] = ['terms_of_use', 'personal_data_processing'] as const;

/**
 * Type union des consentements possibles. Dérivé de `CONSENT_TYPES` —
 * un ajout dans le tuple propage automatiquement le type.
 */
export type ConsentType = (typeof CONSENT_TYPES)[number];

/**
 * Longueur maximale d'un mot de passe (borne haute).
 *
 * ⚠️ **Pas un choix de sécurité** — argon2 hash un mot de passe de
 *    200 chars en O(200), la borne évite juste un DoS via un body
 *    géant. La longueur MINIMALE est décidée par la politique backend
 *    (`PasswordService.validate`), pas ici (l'utilisateur peut se
 *    connecter avec un ancien mot de passe faible).
 */
export const AUTH_MAX_PASSWORD_LENGTH: number = 200;

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — SOURCE DE VÉRITÉ RUNTIME
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps de `POST /v1/auth/login` — générique (email OU téléphone).
 *
 * **2 étapes** :
 *   1. Vérifie le mot de passe. Succès → 200 + cookie + `{ user, session }`.
 *   2. Si un TOTP est enrôlé → 401 `auth.mfa_required` + `challengeToken`
 *      (aucun cookie, aucune session créée). Le client appelle
 *      `POST /v1/auth/mfa/challenge` avec ce token + code.
 *
 * ⚠️ **Anti-énumération** — email inconnu et mot de passe faux
 *    renvoient la même 401 `auth.invalid_credentials`. Pas d'écart
 *    de timing (hash factice `DUMMY_HASH` vérifié).
 *
 * @example
 *   { email: 'amina@example.cm', password: 'CorrectHorseBattery&123' }
 *   { phoneE164: '+237655000000', password: 'CorrectHorseBattery&123' }
 */
export const LoginSchema = z
  .object({
    /**
     * Email du compte. EXACTEMENT UN de `email` ou `phoneE164` doit
     * être fourni (refine `.strict()`).
     *
     * ⚠️ Normalisé en `toLowerCase().trim()` avant validation.
     * ⚠️ Un email inconnu renvoie la même 401 que mot de passe faux
     *    (anti-énumération).
     */
    email: z
      .email('Format email invalide')
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),

    /**
     * Téléphone au format E.164 (`+237655000000`). EXACTEMENT UN de
     * `email` ou `phoneE164` doit être fourni.
     *
     * ⚠️ L'indicatif pays est obligatoire (pas de numéro national).
     */
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis (ex: +237655000000)')
      .optional(),

    /**
     * Mot de passe en clair. Vérifié via argon2id.
     *
     * ⚠️ Pas de politique `minLength` côté schéma — le backend accepte
     *    les anciens mots de passe faibles (l'utilisateur doit pouvoir
     *    se connecter). La politique de robustesse s'applique
     *    uniquement à `register` et `password-reset/confirm`.
     */
    password: z.string().min(1).max(AUTH_MAX_PASSWORD_LENGTH),
  })
  .strict()
  .refine((d) => Boolean(d.email) !== Boolean(d.phoneE164), {
    message: 'Fournir exactement un des deux : email OU phoneE164',
    path: ['email'],
  });

/**
 * Type inféré du body de login (utilisé dans les signatures de
 * use-case).
 */
export type LoginBody = z.infer<typeof LoginSchema>;

/**
 * Entrée du use-case `LoginUseCase.execute()`.
 *
 * Étend `LoginBody` avec les métadonnées HTTP (non transportées par
 * le body Zod — le controller les ajoute).
 */
export interface LoginUseCaseInput extends LoginBody {
  /** Adresse IP de la requête (extraite par le controller via `req.ip`). */
  ipAddress: string | null;
  /** User-Agent de la requête (tronqué à 512 chars par la DB). */
  userAgent: string | null;
  /** UUID de l'appareil (Phase 4 : lu depuis `X-Device-Id` header). */
  deviceId: string | null;
  /** TTL de session (`session.ttlSeconds` de config). */
  ttlSeconds: number;
  /**
   * Organisation d'où vient la session (login via `<slug>.guc.cm`).
   * Purement informatif — stocké dans `user_sessions.organization_id`.
   *
   * ⚠️ Si MFA requis, cet `organizationId` est actuellement PERDU
   *    dans le challenge token (limitation V1). La session créée
   *    par `/v1/auth/mfa/challenge` portera `organizationId = null`.
   */
  organizationId?: string | null;
}

/**
 * Entrée du use-case `MfaChallengeUseCase.execute()`.
 *
 * Étend `MfaChallengeBody` avec les métadonnées HTTP (non transportées
 * par le body Zod — le controller les ajoute).
 */
export interface MfaChallengeUseCaseInput extends MfaChallengeBody {
  /** Adresse IP de la requête (extraite par le controller via `req.ip`). */
  ipAddress: string | null;
  /** User-Agent de la requête (tronqué à 512 chars par la DB). */
  userAgent: string | null;
  /** UUID de l'appareil (Phase 4 : lu depuis `X-Device-Id` header). */
  deviceId: string | null;
  /** TTL de session (`session.ttlSeconds` de config). */
  ttlSeconds: number;
}

/**
 * Entrée du use-case `RefreshSessionUseCase.execute()`.
 *
 * ⚠️ **Pourquoi `sessionId` dans l'input, pas dans `ctx`** —
 *    `TenantContext` (DB-level) ne contient QUE `userId` +
 *    `organizationIds`. `sessionId` est une donnée HTTP
 *    (`RequestContext`), passée explicitement par le controller —
 *    même pattern que `LogoutUseCaseInput`.
 *
 *    Bénéfice : le use-case reste **découplé du transport HTTP**.
 *    Un job cron ou un test peut invoquer `execute()` sans
 *    `RequestContext` — il suffit de fournir un `sessionId` connu.
 */
export interface RefreshSessionInput {
  /** UUID de la session à rafraîchir (typiquement `ctx.sessionId`). */
  sessionId: string;
}

/**
 * Résultat de `RefreshSessionUseCase.execute()` — nouveau token brut
 * (à poser dans le cookie httpOnly par le controller) + métadonnées de
 * session sérialisées.
 */
export interface RefreshSessionResult {
  /** Nouveau token brut — JAMAIS dans le body JSON, uniquement Set-Cookie. */
  token: string;
  /** Métadonnées de session (nouveau `expiresAt`, `lastSeenAt`…). */
  session: SessionResponseDto;
}

/**
 * Résultat de `executeRequest()`. Volontairement vide — la réponse HTTP
 * est la même que le compte existe ou non (anti-énumération).
 */
export interface PasswordResetRequestResult {
  /** Indicateur interne (log only) — jamais retourné au client. */
  sent: boolean;
}

/**
 * Résultat de `executeConfirm()`.
 */
export interface PasswordResetConfirmResult {
  userId: string;
  sessionsRevoked: number;
}

/**
 * Entrée du use-case — validée par `ChangePasswordSchema` (Zod).
 *
 * ⚠️ **`currentPassword` — optionnel** — requis uniquement si un mot
 *    de passe existe déjà (`user.passwordHash !== null`). Pour un
 *    compte OAuth-only, laisser `undefined` (SET mode).
 */
export interface ChangePasswordInput {
  /** Mot de passe actuel (requis si `user.passwordHash` non-null). */
  currentPassword?: string;
  /** Nouveau mot de passe (politique `PasswordService.validate`). */
  newPassword: string;
}

/**
 * Résultat du use-case — toutes les métriques utiles au controller
 * (cookie de session courant n'est PAS révoqué, seule la métrique
 * `sessionsRevoked` est retournée).
 */
export interface ChangePasswordResult {
  /** `true` si c'était le PREMIER password (SET mode). */
  wasFirstPassword: boolean;
  /** Nombre de sessions AUTRES que la courante révoquées. */
  sessionsRevoked: number;
}

/**
 * Entrée du use-case `LogoutUseCase.execute()`.
 *
 * `sessionId` provient de `ctx.sessionId` (posé par `SessionGuard`),
 * jamais du body — un client ne doit pas pouvoir révoquer une autre
 * session en forgeant un ID.
 */
export interface LogoutUseCaseInput {
  /** UUID de la session à révoquer (typiquement `ctx.sessionId`). */
  sessionId: string;
  /** Motif journalisé dans `user_sessions.revocation_reason`. */
  reason?: string;
}

/**
 * Corps de `POST /v1/auth/register`.
 *
 * **Inscription complète** : fullName + email ou téléphone + password
 * + consentements à jour. Au moins un des deux canaux
 * (`email` / `phoneE164`) est requis — les deux sont acceptés
 * simultanément (l'UI décide quel canal vérifier en premier).
 *
 * ⚠️ `acceptedConsents` doit contenir **les 2 types** (min 2, max 2
 * au niveau Zod). Le use-case vérifie en plus qu'ils sont DISTINCTS
 * et à la version courante.
 *
 * ⚠️ Le compte est créé en `pending_verification` — pas de session
 * après `register`. Le client doit `verify-contact` puis `login`.
 */
export const RegisterSchema = z
  .object({
    /**
     * Nom complet affiché (header, cartes de membre, factures).
     * 2–200 chars après trim.
     */
    fullName: z
      .string()
      .trim()
      .min(2, 'Nom trop court (min 2 caractères)')
      .max(200, 'Nom trop long (max 200 caractères)'),

    /**
     * Email (au moins un des deux contacts requis). Normalisé
     * `toLowerCase().trim()`.
     *
     * ⚠️ Unicité vérifiée côté DB (`users_email_key`) — un email
     *    existant renvoie 409 `auth.email_taken`.
     */
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),

    /**
     * Téléphone E.164 (au moins un des deux contacts requis).
     *
     * ⚠️ Unicité vérifiée côté DB (`users_phone_key`) — un téléphone
     *    existant renvoie 409 `auth.phone_taken`.
     */
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis')
      .optional(),

    /**
     * Mot de passe en clair. **Politique GUC appliquée** par
     * `PasswordService.validate` (longueur, complexité, dictionnaire).
     */
    password: z.string().min(1).max(AUTH_MAX_PASSWORD_LENGTH),

    /**
     * Code locale ISO 639 (2-3 lettres). Utilisé pour traduire les
     * messages (emails, notifications) dans la langue de l'utilisateur.
     */
    locale: z.string().regex(AUTH_LOCALE_REGEX, 'Code langue ISO 639 invalide'),

    /**
     * Les 2 consentements obligatoires. Min 2, max 2 (Zod) — le
     * use-case vérifie en plus que les 2 types sont DISTINCTS et à
     * la version courante du document.
     *
     * ⚠️ `documentVersion` doit correspondre à la version courante
     *    (`CURRENT_DOCUMENT_VERSIONS`) — sinon 422 `auth.consent_outdated`.
     */
    acceptedConsents: z
      .array(
        z.object({
          /** Type de consentement (2 obligatoires). */
          consent: z.enum(CONSENT_TYPES),
          /** Version du document accepté (ex. `1.0`). */
          documentVersion: z.string().trim().min(1).max(40),
        }),
      )
      .min(2, 'Les 2 consentements obligatoires doivent être acceptés')
      .max(2, 'Trop de consentements — exactement 2 attendus'),
  })
  .strict()
  .refine((d) => Boolean(d.email) || Boolean(d.phoneE164), {
    message: 'Au moins un email ou un téléphone est requis',
    path: ['email'],
  });

/**
 * Type inféré du body de register.
 */
export type RegisterBody = z.infer<typeof RegisterSchema>;

/**
 * Corps de `POST /v1/auth/verify-contact`.
 *
 * Le client fournit l'email OU le téléphone ciblé + le code à 6 chiffres
 * reçu. Le serveur résout l'utilisateur, retrouve les challenges actifs
 * `signup` / `contact_change`, vérifie le code, et consomme le challenge
 * en cas de succès.
 *
 * ⚠️ Cet endpoint ne crée PAS de session — le client doit `login`
 * après. (Anti-pattern : auto-login sur un endpoint public contourne
 * le MFA enrôlé.)
 *
 * ⚠️ Anti-énumération : un email/téléphone inconnu renvoie la même
 *    erreur `auth.challenge_invalid` qu'un code faux.
 */
export const VerifyContactSchema = z
  .object({
    /** Email ciblé (exactement un de email/phoneE164). */
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),

    /** Téléphone E.164 ciblé (exactement un de email/phoneE164). */
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis')
      .optional(),

    /** Code à 6 chiffres reçu par email/SMS. */
    code: z
      .string()
      .trim()
      .regex(AUTH_CODE_6_DIGITS_REGEX, 'Code à 6 chiffres requis'),
  })
  .strict()
  .refine((d) => Boolean(d.email) !== Boolean(d.phoneE164), {
    message: 'Fournir exactement un des deux : email OU phoneE164',
    path: ['email'],
  });

/**
 * Type inféré du body de verify-contact.
 */
export type VerifyContactBody = z.infer<typeof VerifyContactSchema>;

/**
 * Corps de `POST /v1/auth/password-reset/request`.
 *
 * **Anti-énumération** : la réponse est TOUJOURS `200 { ok: true }`,
 * que le compte existe ou non. Le serveur envoie un code si le compte
 * existe, ne fait rien sinon — sans le révéler au client.
 */
export const PasswordResetRequestSchema = z
  .object({
    /** Email ciblé (exactement un de email/phoneE164). */
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),

    /** Téléphone E.164 ciblé (exactement un de email/phoneE164). */
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis')
      .optional(),
  })
  .strict()
  .refine((d) => Boolean(d.email) !== Boolean(d.phoneE164), {
    message: 'Fournir exactement un des deux : email OU phoneE164',
    path: ['email'],
  });

/**
 * Type inféré du body de password-reset/request.
 */
export type PasswordResetRequestBody = z.infer<
  typeof PasswordResetRequestSchema
>;

/**
 * Corps de `POST /v1/auth/password-reset/confirm`.
 *
 * Vérifie le code à 6 chiffres, applique la politique sur `newPassword`,
 * hashe, et révoque TOUTES les sessions de l'utilisateur (compromission
 * potentielle — le compte était accessible).
 */
export const PasswordResetConfirmSchema = z
  .object({
    /** Email ciblé (exactement un de email/phoneE164). */
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),

    /** Téléphone E.164 ciblé (exactement un de email/phoneE164). */
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis')
      .optional(),

    /** Code à 6 chiffres reçu par email/SMS. */
    code: z
      .string()
      .trim()
      .regex(AUTH_CODE_6_DIGITS_REGEX, 'Code à 6 chiffres requis'),

    /**
     * Nouveau mot de passe. Politique GUC appliquée par
     * `PasswordService.validate`.
     */
    newPassword: z.string().min(1).max(AUTH_MAX_PASSWORD_LENGTH),
  })
  .strict()
  .refine((d) => Boolean(d.email) !== Boolean(d.phoneE164), {
    message: 'Fournir exactement un des deux : email OU phoneE164',
    path: ['email'],
  });

/**
 * Type inféré du body de password-reset/confirm.
 */
export type PasswordResetConfirmBody = z.infer<
  typeof PasswordResetConfirmSchema
>;

// ══════════════════════════════════════════════════════════════════════════════
// CHANGE PASSWORD
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Schéma de changement / définition de mot de passe.
 *
 * ⚠️ **`currentPassword` optionnel** — requis uniquement si le compte
 *    a déjà un mot de passe (`users.password_hash IS NOT NULL`). Pour
 *    un compte OAuth-only, laisser `undefined` (SET mode).
 *
 * ⚠️ **Politique appliquée par `PasswordService.validate()`** — ce
 *    schéma ne vérifie QUE la forme (non-vide, ≤ 128 chars). La
 *    politique (12+ chars, uppercase, lowercase, digit, special) est
 *    appliquée dans le use-case → 400 `auth.password_weak`.
 */
export const ChangePasswordSchema = z
  .object({
    /** Mot de passe actuel (requis pour un CHANGE, interdit pour un SET). */
    currentPassword: z.string().min(1).max(128).optional(),
    /** Nouveau mot de passe (politique appliquée par le use-case). */
    newPassword: z.string().min(1).max(128),
  })
  .strict();

/** Type inféré du body `PATCH /v1/me/password`. */
export type ChangePasswordBody = z.infer<typeof ChangePasswordSchema>;

/**
 * Corps de `POST /v1/auth/mfa/challenge` — **étape 2 du flow MFA**.
 *
 * Consomme le `challengeToken` reçu dans le 401 `auth.mfa_required`
 * (émis par `LoginUseCase`), vérifie le code TOTP OU recovery code,
 * et crée la session.
 *
 * ⚠️ **Pas de PII dans le token exposé** — le `challengeToken` porte
 * un UUID signé HMAC. Le client peut le décoder (base64url) mais ne
 * peut PAS le forger.
 *
 * ⚠️ **Un seul de `totpCode` / `recoveryCode`** — refus 400 sinon
 * (Zod `refine`).
 */
export const MfaChallengeSchema = z
  .object({
    /**
     * Challenge token HMAC signé, émis par `LoginUseCase` dans le 401
     * `auth.mfa_required`. Format `<base64url(payload)>.<base64url(hmac)>`.
     *
     * ⚠️ **TTL 5 min** — au-delà, le serveur renvoie 401
     *    `auth.mfa_challenge_expired` (le client doit relancer
     *    `POST /v1/auth/login`).
     *
     * ⚠️ **Ne PAS logger ni stocker ce token** — il vaut un mot de
     *    passe temporaire (permet de valider un TOTP sans re-fournir
     *    le mot de passe pendant 5 min).
     */
    challengeToken: z
      .string()
      .min(1, 'challengeToken requis')
      .max(2048, 'challengeToken trop long'),

    /**
     * Code TOTP à 6 chiffres généré par l'application d'authentification
     * (Google Authenticator, Authy, 1Password, etc.).
     *
     * ⚠️ Exactement un de `totpCode` / `recoveryCode`.
     */
    totpCode: z
      .string()
      .regex(AUTH_CODE_6_DIGITS_REGEX, 'Code TOTP à 6 chiffres requis')
      .optional(),

    /**
     * Code de secours à usage unique — format `XXXXX-XXXXX` (ex.
     * `A1B2C-3D4E5`). Utilisable une seule fois.
     *
     * ⚠️ Exactement un de `totpCode` / `recoveryCode`.
     */
    recoveryCode: z
      .string()
      .regex(AUTH_RECOVERY_CODE_REGEX, 'Format attendu : XXXXX-XXXXX')
      .optional(),
  })
  .strict()
  .refine((d) => Boolean(d.totpCode) !== Boolean(d.recoveryCode), {
    message: 'Fournir exactement un des deux : totpCode OU recoveryCode',
    path: ['totpCode'],
  });

/**
 * Type inféré du body de mfa/challenge.
 */
export type MfaChallengeBody = z.infer<typeof MfaChallengeSchema>;

/**
 * Corps de `POST /v1/auth/logout`.
 *
 * Aucun identifiant — la session courante (posée par `SessionGuard`)
 * suffit. `reason` est journalisé dans `user_sessions.revocation_reason`
 * pour l'audit.
 */
export const LogoutSchema = z
  .object({
    /**
     * Motif de révocation (optionnel). Journalisé pour l'audit.
     * ⚠️ Si fourni, min 3, max 200 chars.
     */
    reason: z
      .string()
      .trim()
      .min(3, 'Motif trop court (min 3 caractères)')
      .max(200, 'Motif trop long (max 200 caractères)')
      .optional(),
  })
  .strict();

/**
 * Type inféré du body de logout.
 */
export type LogoutBody = z.infer<typeof LogoutSchema>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASS-VALIDATOR DTOs — OPENAPI UNIQUEMENT
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Ces classes NE SONT PAS utilisées pour la validation runtime. Le
// `ZodValidationPipe` valide avec les schémas Zod ci-dessus. Les classes
// n'existent que pour `@ApiBody({ type: … })` et la génération OpenAPI
// (frontend devs → Swagger UI, SDK auto-généré).

/**
 * Corps OpenAPI de `POST /v1/auth/login`.
 *
 * ⚠️ **Le flow MFA n'est PAS sur cet endpoint** — si un TOTP est
 *    enrôlé, le serveur renvoie 401 `auth.mfa_required` (voir
 *    `MfaRequiredResponse`) avec un `challengeToken`. Le client
 *    appelle ensuite `POST /v1/auth/mfa/challenge` (voir
 *    `MfaChallengeRequest`).
 */
export class LoginRequest {
  /**
   * Email du compte. EXACTEMENT UN de `email` ou `phoneE164`.
   *
   * ⚠️ Normalisé en minuscules + trim.
   */
  @ApiPropertyOptional({
    description:
      'Email du compte (exactement un de `email` / `phoneE164`). ' +
      'Normalisé en minuscules.',
    example: 'amina@example.cm',
    format: 'email',
    maxLength: 320,
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  /**
   * Téléphone E.164. EXACTEMENT UN de `email` ou `phoneE164`.
   */
  @ApiPropertyOptional({
    description:
      'Téléphone E.164 (exactement un de `email` / `phoneE164`). ' +
      'Indicatif pays obligatoire.',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;

  /**
   * Mot de passe en clair (vérifié via argon2id).
   */
  @ApiProperty({
    description:
      'Mot de passe en clair. En cas de TOTP enrôlé, la réponse est ' +
      '401 `auth.mfa_required` + `challengeToken` (voir ' +
      '`MfaRequiredResponse`).',
    example: 'CorrectHorseBattery&123',
    minLength: 1,
    maxLength: AUTH_MAX_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(AUTH_MAX_PASSWORD_LENGTH)
  password!: string;
}

/**
 * Item de `acceptedConsents` dans `POST /v1/auth/register` (OpenAPI).
 */
export class AcceptedConsentItem {
  /**
   * Type de consentement (2 obligatoires : `terms_of_use` et
   * `personal_data_processing`).
   */
  @ApiProperty({
    enum: CONSENT_TYPES,
    example: 'terms_of_use',
    description:
      'Type de consentement. Les 2 types (terms_of_use + ' +
      'personal_data_processing) doivent être acceptés à l’inscription.',
  })
  @IsIn(CONSENT_TYPES, { message: 'Type de consentement invalide' })
  consent!: ConsentType;

  /**
   * Version du document acceptée (doit correspondre à la version
   * courante servie par le frontend).
   */
  @ApiProperty({
    description:
      'Version du document accepté (ex. `1.0`). Doit correspondre à ' +
      'la version courante — sinon 422 `auth.consent_outdated`.',
    example: '1.0',
    minLength: 1,
    maxLength: 40,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  documentVersion!: string;
}

/**
 * Corps OpenAPI de `POST /v1/auth/register`.
 */
export class RegisterRequest {
  /**
   * Nom complet affiché.
   */
  @ApiProperty({
    description: 'Nom complet affiché (header, factures, cartes de membre).',
    example: 'Amina Fotso',
    minLength: 2,
    maxLength: 200,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  fullName!: string;

  /**
   * Email (au moins un des deux contacts requis).
   */
  @ApiPropertyOptional({
    description:
      'Email (au moins un de `email` / `phoneE164`). Unicité vérifiée ' +
      'côté DB — un email existant renvoie 409 `auth.email_taken`.',
    example: 'amina@example.cm',
    format: 'email',
    maxLength: 320,
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  /**
   * Téléphone E.164 (au moins un des deux contacts requis).
   */
  @ApiPropertyOptional({
    description:
      'Téléphone E.164 (au moins un de `email` / `phoneE164`). Unicité ' +
      'vérifiée côté DB — un téléphone existant renvoie 409 `auth.phone_taken`.',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;

  /**
   * Mot de passe en clair (politique GUC).
   */
  @ApiProperty({
    description:
      'Mot de passe en clair. Politique GUC appliquée (longueur, ' +
      'complexité) par `PasswordService.validate`.',
    example: 'CorrectHorseBattery&123',
    minLength: 1,
    maxLength: AUTH_MAX_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(AUTH_MAX_PASSWORD_LENGTH)
  password!: string;

  /**
   * Code locale ISO 639 (langue de l'utilisateur pour les emails et
   * notifications).
   */
  @ApiProperty({
    description:
      'Code langue ISO 639 (2-3 lettres). Utilisé pour traduire les ' +
      'emails et notifications dans la langue de l’utilisateur.',
    example: 'fr',
    pattern: '^[a-z]{2,3}$',
  })
  @IsString()
  @Matches(AUTH_LOCALE_REGEX)
  locale!: string;

  /**
   * Les 2 consentements obligatoires (types distincts).
   */
  @ApiProperty({
    description:
      'Les 2 consentements obligatoires. Types distincts requis. ' +
      'Versions à la version courante (sinon 422 `auth.consent_outdated`).',
    type: [AcceptedConsentItem],
    minItems: 2,
    maxItems: 2,
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AcceptedConsentItem)
  acceptedConsents!: AcceptedConsentItem[];
}

/**
 * Corps OpenAPI de `POST /v1/auth/verify-contact`.
 */
export class VerifyContactRequest {
  /**
   * Email ciblé (exactement un de email/phoneE164).
   */
  @ApiPropertyOptional({
    description: 'Email ciblé (exactement un de `email` / `phoneE164`).',
    format: 'email',
    example: 'amina@example.cm',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  /**
   * Téléphone E.164 ciblé (exactement un de email/phoneE164).
   */
  @ApiPropertyOptional({
    description:
      'Téléphone E.164 ciblé (exactement un de `email` / `phoneE164`).',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;

  /**
   * Code à 6 chiffres reçu par email/SMS.
   */
  @ApiProperty({
    description: 'Code à 6 chiffres reçu par email ou SMS.',
    example: '482913',
    pattern: '^[0-9]{6}$',
  })
  @IsString()
  @Matches(AUTH_CODE_6_DIGITS_REGEX)
  code!: string;
}

/**
 * Corps OpenAPI de `POST /v1/auth/password-reset/request`.
 */
export class PasswordResetRequest {
  /**
   * Email ciblé (exactement un de email/phoneE164).
   */
  @ApiPropertyOptional({
    description:
      'Email ciblé (exactement un de `email` / `phoneE164`). ' +
      'Anti-énumération : 200 même si le compte n’existe pas.',
    format: 'email',
    example: 'amina@example.cm',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  /**
   * Téléphone E.164 ciblé (exactement un de email/phoneE164).
   */
  @ApiPropertyOptional({
    description:
      'Téléphone E.164 ciblé (exactement un de `email` / `phoneE164`). ' +
      'Anti-énumération : 200 même si le compte n’existe pas.',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;
}

/**
 * Corps OpenAPI de `POST /v1/auth/password-reset/confirm`.
 */
export class PasswordResetConfirmRequest {
  /**
   * Email ciblé (exactement un de email/phoneE164).
   */
  @ApiPropertyOptional({
    description: 'Email ciblé (exactement un de `email` / `phoneE164`).',
    format: 'email',
    example: 'amina@example.cm',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  /**
   * Téléphone E.164 ciblé (exactement un de email/phoneE164).
   */
  @ApiPropertyOptional({
    description:
      'Téléphone E.164 ciblé (exactement un de `email` / `phoneE164`).',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;

  /**
   * Code à 6 chiffres reçu par email/SMS.
   */
  @ApiProperty({
    description: 'Code à 6 chiffres reçu par email ou SMS.',
    example: '482913',
    pattern: '^[0-9]{6}$',
  })
  @IsString()
  @Matches(AUTH_CODE_6_DIGITS_REGEX)
  code!: string;

  /**
   * Nouveau mot de passe (politique GUC).
   */
  @ApiProperty({
    description:
      'Nouveau mot de passe. Politique GUC appliquée. Révoque toutes ' +
      'les sessions existantes (compromission potentielle).',
    example: 'NewCorrectHorse&123',
    minLength: 1,
    maxLength: AUTH_MAX_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(AUTH_MAX_PASSWORD_LENGTH)
  newPassword!: string;
}

/**
 * Corps OpenAPI de `PATCH /v1/me/password`.
 */
export class ChangePasswordRequest {
  /**
   * Mot de passe actuel — requis uniquement si le compte a déjà un
   * mot de passe. Omettre pour définir un mot de passe sur un compte
   * OAuth-only.
   */
  @ApiPropertyOptional({
    description:
      'Mot de passe actuel. **Requis** si le compte a déjà un mot de ' +
      'passe (mode CHANGE). **Omettre** pour définir un mot de passe ' +
      'sur un compte OAuth-only (mode SET).',
    minLength: 1,
    maxLength: 128,
    example: 'CorrectHorseBattery&123',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword?: string;

  /**
   * Nouveau mot de passe — politique GUC appliquée (12+ chars,
   * uppercase, lowercase, digit, special). Violation → 400
   * `auth.password_weak` avec détail par règle.
   */
  @ApiProperty({
    description:
      'Nouveau mot de passe. Politique GUC appliquée (12+ chars, ' +
      'uppercase, lowercase, digit, special). Violation → 400 ' +
      '`auth.password_weak` avec la liste exhaustive des règles non ' +
      'respectées.',
    minLength: 1,
    maxLength: 128,
    example: 'NewCorrectHorse&456',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  newPassword!: string;
}

/**
 * Corps OpenAPI de `POST /v1/auth/mfa/challenge` — **étape 2 du flow MFA**.
 *
 * Utilisé après un 401 `auth.mfa_required` (voir `MfaRequiredResponse`).
 * Le client transmet le `challengeToken` + un code TOTP OU un code
 * de secours. **Aucune re-validation du mot de passe** — le
 * challenge token prouve que l'étape 1 a réussi.
 */
export class MfaChallengeRequest {
  /**
   * Challenge token HMAC signé, retourné dans le 401 `auth.mfa_required`.
   * TTL 5 min.
   */
  @ApiProperty({
    description:
      'Challenge token HMAC signé, retourné par `login` dans le 401 ' +
      '`auth.mfa_required` (champ `challengeToken`). Transporte ' +
      'l’`userId` sans l’exposer. TTL 5 min.',
    example: 'eyJ1c2VySWQiOiIuLi4ifQ.abc123def456',
    minLength: 1,
    maxLength: 2048,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2048)
  challengeToken!: string;

  /**
   * Code TOTP à 6 chiffres (exactement un de totpCode/recoveryCode).
   */
  @ApiPropertyOptional({
    description:
      'Code TOTP à 6 chiffres généré par l’application d’authentification ' +
      '(Google Authenticator, Authy, 1Password). Exactement un de ' +
      '`totpCode` / `recoveryCode`.',
    example: '123456',
    pattern: '^[0-9]{6}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_CODE_6_DIGITS_REGEX)
  totpCode?: string;

  /**
   * Code de secours à usage unique (exactement un de totpCode/recoveryCode).
   */
  @ApiPropertyOptional({
    description:
      'Code de secours à usage unique — format `XXXXX-XXXXX` (ex. ' +
      '`A1B2C-3D4E5`). Utilisable une seule fois. Exactement un de ' +
      '`totpCode` / `recoveryCode`.',
    example: 'A1B2C-3D4E5',
    pattern: '^[A-HJ-KM-NP-Z2-9]{5}-[A-HJ-KM-NP-Z2-9]{5}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_RECOVERY_CODE_REGEX)
  recoveryCode?: string;
}

/**
 * Corps OpenAPI de `POST /v1/auth/logout`.
 */
export class LogoutRequest {
  /**
   * Motif de révocation (optionnel, journalisé pour l'audit).
   */
  @ApiPropertyOptional({
    description:
      'Motif journalisé dans `user_sessions.revocation_reason`. ' +
      'Optionnel.',
    example: 'user_logout',
    minLength: 3,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  reason?: string;
}

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS DE RÉPONSE — OPENAPI UNIQUEMENT
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Les réponses ne sont pas validées par Zod au runtime (elles sont
// produites par les use-cases). Ces classes servent à documenter
// `@ApiResponse({ type: … })` et à générer le SDK client.

/**
 * Réponse de `POST /v1/auth/login` — succès (utilisateur sans MFA).
 *
 * ⚠️ **Le jeton de session n'est JAMAIS dans le body** — il est posé
 *    en `Set-Cookie: <cookieName>=…; HttpOnly; Secure; SameSite=Lax`.
 *    Un XSS ne peut pas le lire.
 *
 * ⚠️ **Si MFA requis** → cette réponse n'est PAS utilisée. Le serveur
 *    renvoie 401 `auth.mfa_required` + `challengeToken` (voir
 *    `MfaRequiredResponse`).
 *
 * ⚠️ **`type: () => X` obligatoire** sur les champs de type classe —
 *    sans ça, `@nestjs/swagger` résout `user` et `session` en `Object`
 *    (réflection TS), ce qui produit `Record<string, never>` dans
 *    `@workspace/contracts`. Avec `type: () => UserResponse` (arrow
 *    function pour éviter la circular ref), OpenAPI génère un `$ref`
 *    correct.
 */
export class LoginResponse {
  /**
   * Utilisateur authentifié (sans champ sensible : pas de
   * `passwordHash`, `failedLoginCount`, `lockedUntil`, etc.).
   */
  @ApiProperty({
    description:
      'Utilisateur authentifié (sans champ sensible : pas de ' +
      '`passwordHash`, `failedLoginCount`, `lockedUntil`).',
    type: () => UserResponse,
    example: {
      id: '00000000-0000-4000-8000-000000000000',
      fullName: 'Amina Fotso',
      email: 'amina@example.cm',
      status: 'active',
      locale: 'fr',
    },
  })
  user!: UserResponse;

  /**
   * Session créée — métadonnées (pas de `tokenHash`, pas de `token`).
   */
  @ApiProperty({
    description: 'Session créée — métadonnées (sans `token_hash`).',
    type: () => SessionResponseDto,
    example: {
      id: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-06-01T10:00:00.000Z',
      expiresAt: '2026-06-02T10:00:00.000Z',
      isCurrent: true,
    },
  })
  session!: SessionResponseDto;
}

/**
 * Réponse de `POST /v1/auth/login` — quand un TOTP est requis (401).
 *
 * Le client doit appeler `POST /v1/auth/mfa/challenge` avec le
 * `challengeToken` + un code TOTP/recovery. **Aucune session n'est
 * créée à ce stade** — aucune cookie n'est posé.
 */
export class MfaRequiredResponse {
  /**
   * URI identifiant le type d'erreur (RFC 9457).
   */
  @ApiProperty({
    description: 'URI identifiant le type d’erreur (RFC 9457).',
    example: 'https://guc.cm/errors/auth-mfa-required',
  })
  type!: string;

  /**
   * Titre court lisible (traduit).
   */
  @ApiProperty({
    description: 'Titre court lisible (traduit).',
    example: 'Code MFA requis',
  })
  title!: string;

  /**
   * Code HTTP (toujours 401).
   */
  @ApiProperty({
    description: 'Code HTTP (toujours 401 pour ce cas).',
    example: 401,
  })
  status!: number;

  /**
   * Instruction pour le client.
   */
  @ApiProperty({
    description:
      'Instruction pour le client (transmettre le `challengeToken` + un ' +
      'code à `POST /v1/auth/mfa/challenge`).',
    example: 'Un second facteur est requis. Utilisez `challengeToken`.',
  })
  detail!: string;

  /**
   * Code applicatif stable (`auth.mfa_required`).
   */
  @ApiProperty({
    description: 'Code applicatif stable (utilisable pour le branchement).',
    example: 'auth.mfa_required',
  })
  code!: string;

  /**
   * Indicateur client : un code MFA est attendu.
   */
  @ApiProperty({
    description:
      'Indicateur client : un code MFA est attendu. Équivalent à ' +
      '`code === "auth.mfa_required"` mais plus rapide à tester.',
    example: true,
  })
  requiresMfa!: true;

  /**
   * Challenge token HMAC signé — à transmettre tel quel à
   * `POST /v1/auth/mfa/challenge`. Transporte l'`userId` sans
   * l'exposer. TTL 5 min.
   */
  @ApiProperty({
    description:
      'Challenge token HMAC signé — à transmettre tel quel à ' +
      '`POST /v1/auth/mfa/challenge`. Transporte l’`userId` sans ' +
      'l’exposer. TTL 5 min (au-delà → 401 `auth.mfa_challenge_expired`).',
    example: 'eyJ1c2VySWQiOiIuLi4ifQ.abc123def456',
  })
  challengeToken!: string;
}

/**
 * Forme minimale de l'utilisateur retourné par `POST /v1/auth/register`
 * et `POST /v1/auth/register/:slug`.
 *
 * ⚠️ Pas de session créée à ce stade — le compte est
 *    `pending_verification` et le client doit `verify-contact` puis
 *    `login` pour obtenir un cookie.
 *
 * ⚠️ Ne contient AUCUN champ sensible (`passwordHash`,
 *    `emailVerifiedAt`, etc.) — c'est un sous-ensemble volontairement
 *    réduit de `UserResponse`.
 *
 * ⚠️ **`type: String` sur `email` et `phoneE164`** — sans ça,
 *    `openapi-typescript` génère `Record<string, never>` (bug de
 *    réflexion `@nestjs/swagger` sur `string | null`).
 */
export class RegisterUserDto {
  /**
   * UUID de l'utilisateur créé.
   */
  @ApiProperty({
    description: 'UUID de l’utilisateur créé.',
    format: 'uuid',
    example: '00000000-0000-4000-8000-000000000000',
  })
  id!: string;

  /**
   * Nom complet affiché.
   */
  @ApiProperty({
    description: 'Nom complet affiché.',
    example: 'Amina Fotso',
  })
  fullName!: string;

  /**
   * Email (nullable — un compte peut n'avoir qu'un téléphone).
   */
  @ApiPropertyOptional({
    description:
      'Email (null si l’utilisateur s’est inscrit par téléphone uniquement).',
    nullable: true,
    type: String,
    format: 'email',
    example: 'amina@example.cm',
  })
  email!: string | null;

  /**
   * Téléphone E.164 (nullable — un compte peut n'avoir qu'un email).
   */
  @ApiPropertyOptional({
    description:
      'Téléphone E.164 (null si l’utilisateur s’est inscrit par email uniquement).',
    nullable: true,
    type: String,
    example: '+237655000000',
  })
  phoneE164!: string | null;

  /**
   * Statut du compte (toujours `pending_verification` à l'inscription).
   */
  @ApiProperty({
    description:
      'Statut du compte (toujours `pending_verification` à l’inscription). ' +
      'Passe `active` après `verify-contact`.',
    enum: [
      'pending_verification',
      'active',
      'locked',
      'disabled',
      'anonymized',
    ],
    example: 'pending_verification',
  })
  status!:
    'pending_verification' | 'active' | 'locked' | 'disabled' | 'anonymized';
}

/**
 * Réponse de `POST /v1/auth/register` — succès (201).
 *
 * ⚠️ **Les codes de vérification en clair (`challenges[].code`) sont
 *    retournés UNIQUEMENT en environnement de développement**. En
 *    production, ils sont envoyés par le gateway SMS/email (Phase 4)
 *    et absents du body.
 */
export class RegisterResponse {
  /**
   * Utilisateur créé (statut `pending_verification`).
   */
  @ApiProperty({
    description: 'Utilisateur créé (statut `pending_verification`).',
    type: () => RegisterUserDto,
    example: {
      id: '00000000-0000-4000-8000-000000000000',
      fullName: 'Amina Fotso',
      email: 'amina@example.cm',
      phoneE164: null,
      status: 'pending_verification',
    },
  })
  user!: RegisterUserDto;

  /**
   * Codes de vérification en clair (dev uniquement — à supprimer en
   * production).
   */
  @ApiPropertyOptional({
    description:
      'Codes de vérification en clair (dev uniquement — à supprimer ' +
      'en production). En production, ces codes partent par le gateway ' +
      'SMS/email (Phase 4) et sont ABSENTS du body.',
    example: [
      {
        channel: 'email',
        target: 'amina@example.cm',
        purpose: 'signup',
        code: '482913',
      },
    ],
  })
  challenges?: object[];
}

/**
 * Réponse de `POST /v1/auth/verify-contact` — succès (200).
 */
export class VerifyContactResponse {
  /**
   * Vrai si la vérification a réussi.
   */
  @ApiProperty({
    description: 'Vrai si la vérification a réussi.',
    example: true,
  })
  verified!: boolean;

  /**
   * UUID de l'utilisateur vérifié.
   */
  @ApiProperty({
    description: 'UUID de l’utilisateur vérifié.',
    format: 'uuid',
    example: '00000000-0000-4000-8000-000000000000',
  })
  userId!: string;

  /**
   * Vrai si l'utilisateur était déjà `active` avant l'appel.
   */
  @ApiProperty({
    description:
      'Vrai si l’utilisateur était déjà `active` avant l’appel ' +
      '(idempotence — un re-verify ne casse pas).',
    example: false,
  })
  alreadyActive!: boolean;

  /**
   * Canal utilisé pour la vérification.
   */
  @ApiProperty({
    description: 'Canal utilisé pour la vérification.',
    enum: ['email', 'phone'],
    example: 'email',
  })
  channel!: 'email' | 'phone';
}

/**
 * Réponse de `POST /v1/auth/password-reset/request` — succès (200).
 *
 * Toujours `{ ok: true }` — anti-énumération (ne révèle pas si le
 * compte existe).
 */
export class PasswordResetRequestResponse {
  /**
   * Toujours `true`.
   */
  @ApiProperty({
    description:
      'Toujours `true` (anti-énumération — ne révèle pas si le compte ' +
      'existe).',
    example: true,
  })
  ok!: true;
}

/**
 * Réponse de `POST /v1/auth/password-reset/confirm` — succès (200).
 */
export class PasswordResetConfirmResponse {
  /**
   * Toujours `true`.
   */
  @ApiProperty({
    description:
      'Toujours `true` (mot de passe mis à jour, sessions révoquées).',
    example: true,
  })
  ok!: true;
}

/**
 * Réponse de `PATCH /v1/me/password` — succès (200).
 *
 * **2 modes couverts** (transparents pour le client) :
 *   - **SET** — compte OAuth-only, `password_hash` était NULL →
 *     `wasFirstPassword: true`. Le compte débloque désormais l'unlink
 *     du dernier provider OAuth (`oauth.last_auth_method`).
 *   - **CHANGE** — compte avec password existant →
 *     `wasFirstPassword: false`.
 *
 * ⚠️ **Révoque les AUTRES sessions** — la session courante est
 *    préservée (le user reste connecté là où il agit), les autres
 *    devices (attaquant potentiel) sont tués. Le client doit afficher
 *    un message du type « Mot de passe mis à jour. N autres sessions
 *    déconnectée(s). ».
 *
 * ⚠️ **Pas de token dans le body** — le cookie httpOnly `guc_session`
 *    est INCHANGÉ (la session courante n'est pas rotée par ce endpoint,
 *    elle est juste préservée).
 */
export class ChangePasswordResponse {
  /**
   * Toujours `true` (une erreur est levée sinon).
   */
  @ApiProperty({
    description: 'Toujours `true` (une erreur est levée sinon).',
    example: true,
    enum: [true],
  })
  ok!: true;

  /**
   * `true` si c'était le PREMIER mot de passe (compte OAuth-only).
   */
  @ApiProperty({
    description:
      '`true` si c’était le PREMIER mot de passe (compte OAuth-only, ' +
      '`password_hash` était NULL). `false` si c’était un change ' +
      'classique d’un mot de passe existant.',
    example: false,
  })
  wasFirstPassword!: boolean;

  /**
   * Nombre de sessions **autres que la courante** révoquées.
   *
   * ⚠️ **La session courante n'est PAS comptée** — elle est préservée.
   *    `0` si aucune autre session n'était active (cas normal mono-device).
   */
  @ApiProperty({
    description:
      'Nombre de sessions autres que la courante révoquées. La session ' +
      'courante est préservée (non comptée). `0` si aucune autre ' +
      'session n’était active.',
    example: 2,
  })
  sessionsRevoked!: number;
}

/**
 * Réponse de `POST /v1/auth/logout` — succès (200).
 *
 * `revoked: false` si la session était déjà révoquée/introuvable —
 * idempotence stricte (le client peut double-cliquer).
 */
export class LogoutResponse {
  /**
   * Vrai si une ligne `user_sessions` a été révoquée.
   */
  @ApiProperty({
    description:
      'Vrai si une ligne `user_sessions` a été révoquée. Faux si la ' +
      'session était déjà révoquée/introuvable (idempotence).',
    example: true,
  })
  revoked!: boolean;
}

/**
 * Réponse de `POST /v1/auth/mfa/challenge` — succès (200).
 *
 * Cookie de session posé. Body contient les métadonnées de session
 * (pas de token — le cookie est httpOnly).
 */
export class MfaChallengeResponse {
  /**
   * Session créée — cookie httpOnly posé côté serveur.
   */
  @ApiProperty({
    description:
      'Session créée — cookie httpOnly posé. **Le token de session ' +
      'n’est PAS dans le body** (httpOnly = invisible au JS).',
    type: () => SessionResponseDto,
    example: {
      id: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-06-01T10:00:00.000Z',
      expiresAt: '2026-06-02T10:00:00.000Z',
      isCurrent: true,
    },
  })
  session!: SessionResponseDto;
}

/**
 * Réponse de `POST /v1/auth/refresh` — succès (200).
 *
 * ⚠️ **Le nouveau token n'est JAMAIS dans le body** — il est posé en
 *    `Set-Cookie: guc_session=<new_token>; HttpOnly; Secure;
 *    SameSite=Lax; Max-Age=<ttl>`. Le body ne contient QUE les
 *    métadonnées de session.
 *
 * ⚠️ **L'ancien token est invalidé immédiatement** — rotation côté
 *    backend (`UPDATE user_sessions SET token_hash = <new>`). Le
 *    client DOIT utiliser le nouveau cookie (transparent si le
 *    navigateur le re-pose automatiquement sur `Set-Cookie`).
 */
export class RefreshSessionResponse {
  /**
   * Métadonnées de session après rotation — `expiresAt` prolongé,
   * `lastSeenAt` mis à jour.
   */
  @ApiProperty({
    description:
      'Métadonnées de session après rotation — `expiresAt` prolongé, ' +
      '`lastSeenAt` mis à jour. **Le token n’est PAS dans le body** ' +
      '(Set-Cookie uniquement).',
    type: () => SessionResponseDto,
    example: {
      id: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-06-01T10:00:00.000Z',
      lastSeenAt: '2026-06-02T08:00:00.000Z',
      expiresAt: '2026-06-03T08:00:00.000Z',
      isCurrent: true,
    },
  })
  session!: SessionResponseDto;
}

/**
 * Organisation telle qu'exposée dans les réponses login/register par
 * slug. Champs marketables uniquement (via `v_public_organizations`).
 *
 * ⚠️ **`type: String` sur `logoUrl`** — sans ça, `openapi-typescript`
 *    génère `Record<string, never>` (bug `string | null`).
 */
export class OrganizationContextDto {
  /**
   * UUID de l'organisation.
   */
  @ApiProperty({
    description: 'UUID de l’organisation.',
    format: 'uuid',
    example: '22222222-2222-4222-8222-222222222222',
  })
  id!: string;

  /**
   * Slug URL-safe de l'organisation.
   */
  @ApiProperty({
    description:
      'Slug URL-safe de l’organisation (utilisé dans `<slug>.guc.cm`).',
    example: 'acme-cm',
  })
  slug!: string;

  /**
   * Nom d'affichage de l'organisation.
   */
  @ApiProperty({
    description:
      'Nom d’affichage de l’organisation (`tradeName` si défini, ' +
      'sinon `legalName`).',
    example: 'Acme SARL',
  })
  displayName!: string;

  /**
   * URL HTTPS du logo de l'organisation (nullable).
   */
  @ApiPropertyOptional({
    description: 'URL HTTPS du logo de l’organisation (nullable).',
    nullable: true,
    type: String,
    example: 'https://cdn.guc.cm/orgs/acme-cm/logo.png',
  })
  logoUrl!: string | null;
}

/**
 * Réponse de `POST /v1/auth/login/:slug` — succès (utilisateur sans
 * MFA + contexte organisation).
 *
 * Étend la forme de `LoginResponse` avec les informations de relation
 * entre l'utilisateur et l'organisation :
 *   - `isStaff` : membre staff de l'organisation
 *     (`organization_memberships` actif) ;
 *   - `isCustomer` : client/fournisseur de l'organisation
 *     (`business_parties.user_id` non null, non archivé) ;
 *   - `needsOnboarding` : `true` s'il n'est ni staff ni client — le
 *     frontend peut proposer `POST /v1/me/business-parties/join`.
 */
export class LoginWithOrganizationResponse extends LoginResponse {
  /**
   * Contexte de l'organisation cible.
   */
  @ApiProperty({
    description:
      'Contexte de l’organisation cible (slug, nom d’affichage, logo).',
    type: () => OrganizationContextDto,
  })
  organization!: OrganizationContextDto;

  /**
   * Vrai si membre staff (accès backoffice).
   */
  @ApiProperty({
    description: 'Vrai si membre staff (accès backoffice complet). Faux sinon.',
    example: true,
  })
  isStaff!: boolean;

  /**
   * Vrai si client/fournisseur (accès portail).
   */
  @ApiProperty({
    description:
      'Vrai si client/fournisseur (accès portail : factures, paiements).',
    example: false,
  })
  isCustomer!: boolean;

  /**
   * Vrai si ni staff ni client — proposer « Rejoindre l'organisation ».
   */
  @ApiProperty({
    description:
      'Vrai si ni staff ni client — le frontend peut proposer ' +
      '« Rejoindre l’organisation » (`POST /v1/me/business-parties/join`).',
    example: false,
  })
  needsOnboarding!: boolean;
}

/**
 * Réponse de `POST /v1/auth/register/:slug` — succès (201).
 *
 * Étend `RegisterResponse` avec :
 *   - l'organisation cible ;
 *   - l'UUID de la `business_party` créée (pour traçabilité côté client).
 */
export class RegisterForOrgResponse extends RegisterResponse {
  /**
   * Contexte de l'organisation cible.
   */
  @ApiProperty({
    description: 'Contexte de l’organisation cible.',
    type: () => OrganizationContextDto,
  })
  organization!: OrganizationContextDto;

  /**
   * UUID de la `business_party` liée au nouveau compte.
   */
  @ApiProperty({
    description:
      'UUID de la `business_party` créée automatiquement ' +
      '(`is_customer = true`, `signup_source = "landing"`).',
    format: 'uuid',
    example: '33333333-3333-4333-8333-333333333333',
  })
  businessPartyId!: string;
}
