/**
 * Rôle : DTOs partagés par TOUS les contrôleurs HTTP de `features/auth/`.
 * Centralise :
 *   - les regexes canoniques (email, E.164, code 6 chiffres, recovery,
 *     locale ISO 639) ;
 *   - les schémas Zod des bodies de la façade publique `/v1/auth/*` ;
 *   - les classes class-validator (uniquement pour OpenAPI) ;
 *   - les types inférés (`z.infer<>`) utilisés dans les use-cases ;
 *   - les schémas de réponse (pour `@ApiResponse`).
 *
 * ⚠️ **Périmètre strict** : ce fichier ne contient QUE les DTOs de la
 * façade publique `/v1/auth/*` (login, register, verify-contact,
 * password-reset, mfa/challenge, logout). Les DTOs **internes** aux
 * services restent dans leurs dossiers respectifs :
 *
 *   - `verification-challenges/verification-challenges.dto.ts`
 *     → schémas internes du service (create/verify internes)
 *   - `ussd-sessions/ussd-sessions.dto.ts`
 *     → schémas du webhook + machine à états USSD
 *   - `mfa-factors/mfa-factors.dto.ts`
 *     → schémas self-service `/v1/me/mfa/factors`
 *   - `devices/devices.dto.ts`
 *     → schémas self-service `/v1/me/devices`
 *   - `sessions/sessions.dto.ts`
 *     → schémas self-service `/v1/me/sessions`
 *
 * ⚠️ Aucune logique métier — uniquement des contraintes de forme.
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité)
 *   - `@nestjs/swagger` (ApiProperty — OpenAPI)
 *   - `class-validator` (documentation OpenAPI uniquement)
 *   - `class-transformer` (`@Type` pour ValidateNested)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * À respecter :
 *   - **Zod est la source de vérité.** Les classes class-validator ne
 *     servent qu'à documenter OpenAPI. Le `ZodValidationPipe` valide
 *     réellement avec Zod.
 *   - Les corps sont en `.strict()` — un champ inconnu → 400.
 *   - `email` toujours normalisé `.toLowerCase().trim()`.
 *   - `phoneE164` toujours validé contre E.164 (`+[1-9][0-9]{7,14}`).
 *   - `code` / `mfaCode` : exactement 6 chiffres, jamais de string vide.
 *   - `acceptedConsents` : exactement **2** entrées (les 2 types
 *     obligatoires), jamais dupliquées (Zod `.array().min(2).max(2)`
 *     + validation métier du use-case qui vérifie que les 2 types
 *     distincts sont présents).
 *   - Ne JAMAIS exposer `passwordHash`, `token`, `secret`, `secretReference`
 *     dans les schémas de réponse.
 *
 * Migrations d'origine : 0002_identity, 0003_organizations_access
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

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES (regexes + énumérations)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Regex email canonique — alignée sur `users_email_check` (migration
 * 0001). Refuse les espaces, exige un point dans le domaine.
 */
export const AUTH_EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Regex téléphone E.164 — alignée sur `users_phone_e164_check`.
 * `+` obligatoire, premier chiffre 1–9, longueur totale 8 à 15.
 */
export const AUTH_PHONE_E164_REGEX = /^\+[1-9][0-9]{7,14}$/;

/**
 * Regex code locale ISO 639 — alignée sur `locales_code_check`
 * (2 à 3 lettres minuscules).
 */
export const AUTH_LOCALE_REGEX = /^[a-z]{2,3}$/;

/**
 * Regex code de vérification à 6 chiffres — format SMS/email
 * universel. Aligné sur `verification_challenges` (6 chiffres
 * imposés par l'UI).
 */
export const AUTH_CODE_6_DIGITS_REGEX = /^[0-9]{6}$/;

/**
 * Regex code de secours MFA — format `XXXXX-XXXXX`.
 * Alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (23 caractères, sans
 * 0/O/1/I/L pour éviter les erreurs de saisie).
 *
 * Aligné sur `mfa-recovery-codes/mfa-recovery-codes.dto.ts`.
 */
export const AUTH_RECOVERY_CODE_REGEX =
  /^[A-HJ-KM-NP-Z2-9]{5}-[A-HJ-KM-NP-Z2-9]{5}$/i;

/**
 * Slug d'organisation — même format que `organizations.slug` (migration 0024).
 * Le path param est validé côté serveur : un slug inconnu ou non publié
 * retourne 404 `marketplace.organization_not_found`.
 */
const ORG_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,60}[a-z0-9]$/;

/**
 * Types de consentement — alignés sur `CREATE TYPE consent_type`
 * (migration 0001). Les 2 doivent être acceptés à l'inscription.
 */
export const CONSENT_TYPES = [
  'terms_of_use',
  'personal_data_processing',
] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

/** Longueur maximale d'un mot de passe (borne haute, argon2 O(len)). */
export const AUTH_MAX_PASSWORD_LENGTH = 200;

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — SOURCE DE VÉRITÉ RUNTIME
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps de `POST /v1/auth/login`.
 *
 * Deux modes d'identification :
 *   - `email` seul (email déjà vérifié)
 *   - `phoneE164` seul (téléphone déjà vérifié)
 *
 * ⚠️ Exactement un des deux — sinon 400 (`refine`).
 *
 * `mfaCode` est optionnel au premier tour. Si l'utilisateur a un TOTP
 * enrôlé, le serveur renvoie 401 avec `requiresMfa: true` et le client
 * re-poste avec `mfaCode`.
 *
 * @example
 *   { email: 'amina@example.cm', password: '…' }
 *   { phoneE164: '+237655000000', password: '…' }
 *   { email: 'amina@example.cm', password: '…', mfaCode: '123456' }
 */
export const LoginSchema = z
  .object({
    email: z
      .email()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis (ex. +237655000000)')
      .optional(),
    password: z.string().min(1).max(AUTH_MAX_PASSWORD_LENGTH),
    mfaCode: z
      .string()
      .regex(AUTH_CODE_6_DIGITS_REGEX, 'Code MFA à 6 chiffres requis')
      .optional(),
  })
  .strict()
  .refine((d) => Boolean(d.email) !== Boolean(d.phoneE164), {
    message: 'Fournir exactement un des deux : email OU phoneE164',
    path: ['email'],
  });

export type LoginBody = z.infer<typeof LoginSchema>;

/**
 * Entrée du use-case `LoginUseCase.execute()`. Même forme que
 * `LoginBody` enrichie des métadonnées HTTP (IP, User-Agent, device).
 *
 * ⚠️ Le body Zod ne transporte PAS ces métadonnées — le controller
 * les ajoute.
 */
export interface LoginUseCaseInput extends LoginBody {
  ipAddress: string | null;
  userAgent: string | null;
  deviceId: string | null;
  ttlSeconds: number;
  /**
   * Organisation d'où vient la session (login via `<slug>.guc.cm`).
   * Purement informatif — voir `sessions.createForUser`.
   */
  organizationId?: string | null;
}

/**
 * Entrée du use-case `MfaChallengeUseCase.execute()`. Même forme que
 * `MfaChallengeBody` enrichie des métadonnées HTTP (IP, User-Agent,
 * device, TTL) — non transportées par le body Zod.
 */
export interface MfaChallengeUseCaseInput extends MfaChallengeBody {
  ipAddress: string | null;
  userAgent: string | null;
  deviceId: string | null;
  ttlSeconds: number;
  /**
   * Organisation d'où vient la session (login via `<slug>.guc.cm`).
   * Purement informatif — voir `sessions.createForUser`.
   */
  organizationId: string | null;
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
 * **Inscription complète** : fullName + email ou téléphone + password +
 * consentements à jour. Au moins un des deux canaux (`email` /
 * `phoneE164`) est requis — les deux sont acceptés simultanément
 * (l'UI décide quel canal vérifier en premier).
 *
 * ⚠️ `acceptedConsents` doit contenir **les 2 types** (min 2, max 2
 * au niveau Zod). Le use-case vérifie en plus qu'ils sont DISTINCTS
 * et à la version courante (`CURRENT_DOCUMENT_VERSIONS`).
 *
 * ⚠️ Le compte est créé en `pending_verification` — pas de session
 * après `register`. Le client doit `verify-contact` puis `login`.
 */
export const RegisterSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Nom trop court (min 2 caractères)')
      .max(200, 'Nom trop long (max 200 caractères)'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis')
      .optional(),
    password: z.string().min(1).max(AUTH_MAX_PASSWORD_LENGTH),
    locale: z.string().regex(AUTH_LOCALE_REGEX, 'Code langue ISO 639 invalide'),
    acceptedConsents: z
      .array(
        z.object({
          consent: z.enum(CONSENT_TYPES),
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
 */
export const VerifyContactSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis')
      .optional(),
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
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),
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
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(AUTH_EMAIL_REGEX, 'Format email invalide')
      .optional(),
    phoneE164: z
      .string()
      .trim()
      .regex(AUTH_PHONE_E164_REGEX, 'Format E.164 requis')
      .optional(),
    code: z
      .string()
      .trim()
      .regex(AUTH_CODE_6_DIGITS_REGEX, 'Code à 6 chiffres requis'),
    newPassword: z.string().min(1).max(AUTH_MAX_PASSWORD_LENGTH),
  })
  .strict()
  .refine((d) => Boolean(d.email) !== Boolean(d.phoneE164), {
    message: 'Fournir exactement un des deux : email OU phoneE164',
    path: ['email'],
  });

export type PasswordResetConfirmBody = z.infer<
  typeof PasswordResetConfirmSchema
>;

/**
 * Corps de `POST /v1/auth/mfa/challenge`.
 *
 * Second facteur — utilisé quand le client a reçu 401
 * `auth.mfa_required` au premier login. Alternative plus sûre :
 * re-poster `login` avec `mfaCode`.
 *
 * ⚠️ Un seul des deux champs `totpCode` / `recoveryCode` — refus 400
 * sinon. `recoveryCode` est un code de secours à usage unique (`XXXXX-
 * XXXXX`).
 */
export const MfaChallengeSchema = z
  .object({
    userId: z.uuid('userId doit être un UUID'),
    totpCode: z
      .string()
      .regex(AUTH_CODE_6_DIGITS_REGEX, 'Code TOTP à 6 chiffres requis')
      .optional(),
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
    reason: z
      .string()
      .trim()
      .min(3, 'Motif trop court (min 3 caractères)')
      .max(200, 'Motif trop long (max 200 caractères)')
      .optional(),
  })
  .strict();

export type LogoutBody = z.infer<typeof LogoutSchema>;

/**
 * Corps de `POST /v1/auth/login/:slug`.
 *
 * Identique à `LoginSchema` **sauf** que :
 *   - `slug` est extrait du path (pas du body) — on valide juste son format.
 *   - La session est créée avec `context_organization_id = <org.id>`.
 *   - La réponse inclut `organization` + `needsOnboarding`.
 */
export const LoginWithOrgSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().optional(),
    phoneE164: z
      .string()
      .trim()
      .regex(/^\+[1-9][0-9]{7,14}$/)
      .optional(),
    password: z.string().min(1).max(200),
    mfaCode: z
      .string()
      .regex(/^(\d{6}|[A-Z0-9]{8,16})$/)
      .optional(),
  })
  .strict()
  .refine((d) => Boolean(d.email) !== Boolean(d.phoneE164), {
    message: 'Fournissez exactement un email OU un téléphone',
  });

export type LoginWithOrgBody = z.infer<typeof LoginWithOrgSchema>;

/**
 * Corps de `POST /v1/auth/register/:slug`.
 *
 * Le futur client **consent explicitement** à appartenir à l'organisation
 * (il a cliqué « Créer un compte » sur le landing de cette org). La
 * `business_party` est créée automatiquement avec :
 *   - `is_customer = true`
 *   - `signup_source = 'landing'`
 *
 * ⚠️ Le compte reste `pending_verification` : l'utilisateur devra
 *    `verify-contact` puis `login/:slug` pour accéder au portail.
 */
export const RegisterForOrgSchema = z
  .object({
    fullName: z.string().trim().min(2).max(200),
    email: z.string().trim().toLowerCase().email().optional(),
    phoneE164: z
      .string()
      .trim()
      .regex(/^\+[1-9][0-9]{7,14}$/)
      .optional(),
    password: z.string().min(12).max(200),
    locale: z.enum(['fr', 'en', 'es', 'pt', 'ar']),
    acceptedConsents: z
      .array(
        z.object({
          consent: z.enum(['terms_of_use', 'personal_data_processing']),
          documentVersion: z.string().min(1).max(40),
        }),
      )
      .min(2)
      .max(2),
  })
  .strict()
  .refine((d) => Boolean(d.email) || Boolean(d.phoneE164), {
    message: 'Au moins un email ou un téléphone requis',
  });

export type RegisterForOrgBody = z.infer<typeof RegisterForOrgSchema>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASS-VALIDATOR DTOs — OPENAPI UNIQUEMENT
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Ces classes NE SONT PAS utilisées pour la validation runtime. Le
// `ZodValidationPipe` valide avec les schémas Zod ci-dessus. Les classes
// n'existent que pour `@ApiBody({ type: … })` et la génération OpenAPI.

/**
 * Corps OpenAPI de `POST /v1/auth/login`.
 */
export class LoginRequest {
  @ApiPropertyOptional({
    description: 'Email (exactement un de email/phoneE164).',
    example: 'amina@example.cm',
    format: 'email',
    maxLength: 320,
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Téléphone E.164 (exactement un de email/phoneE164).',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;

  @ApiProperty({
    description: 'Mot de passe en clair.',
    example: 'CorrectHorseBattery&123',
    minLength: 1,
    maxLength: AUTH_MAX_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(AUTH_MAX_PASSWORD_LENGTH)
  password!: string;

  @ApiPropertyOptional({
    description:
      'Code TOTP à 6 chiffres — requis si un facteur TOTP est enrôlé ' +
      '(sinon 401 `auth.mfa_required`).',
    example: '123456',
    pattern: '^[0-9]{6}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_CODE_6_DIGITS_REGEX)
  mfaCode?: string;
}

/**
 * Item de `acceptedConsents` dans `POST /v1/auth/register` (OpenAPI).
 */
export class AcceptedConsentItem {
  @ApiProperty({
    enum: CONSENT_TYPES,
    example: 'terms_of_use',
    description: 'Type de consentement.',
  })
  @IsIn(CONSENT_TYPES, { message: 'Type de consentement invalide' })
  consent!: ConsentType;

  @ApiProperty({
    description: 'Version du document acceptée.',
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
  @ApiProperty({
    description: 'Nom complet.',
    example: 'Amina Fotso',
    minLength: 2,
    maxLength: 200,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  fullName!: string;

  @ApiPropertyOptional({
    description: 'Email (au moins un des deux contacts requis).',
    example: 'amina@example.cm',
    format: 'email',
    maxLength: 320,
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Téléphone E.164 (au moins un des deux contacts requis).',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;

  @ApiProperty({
    description: 'Mot de passe (12–128 caractères, mixte).',
    example: 'CorrectHorseBattery&123',
    minLength: 1,
    maxLength: AUTH_MAX_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(AUTH_MAX_PASSWORD_LENGTH)
  password!: string;

  @ApiProperty({
    description: 'Code langue ISO 639.',
    example: 'fr',
    pattern: '^[a-z]{2,3}$',
  })
  @IsString()
  @Matches(AUTH_LOCALE_REGEX)
  locale!: string;

  @ApiProperty({
    description: 'Les 2 consentements obligatoires (types distincts).',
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
  @ApiPropertyOptional({
    description: 'Email (exactement un de email/phoneE164).',
    format: 'email',
    example: 'amina@example.cm',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Téléphone E.164 (exactement un de email/phoneE164).',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;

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
  @ApiPropertyOptional({
    description: 'Email (exactement un de email/phoneE164).',
    format: 'email',
    example: 'amina@example.cm',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Téléphone E.164 (exactement un de email/phoneE164).',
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
  @ApiPropertyOptional({
    description: 'Email (exactement un de email/phoneE164).',
    format: 'email',
    example: 'amina@example.cm',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Téléphone E.164 (exactement un de email/phoneE164).',
    example: '+237655000000',
    pattern: '^\\+[1-9][0-9]{7,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_PHONE_E164_REGEX)
  phoneE164?: string;

  @ApiProperty({
    description: 'Code à 6 chiffres reçu par email ou SMS.',
    example: '482913',
    pattern: '^[0-9]{6}$',
  })
  @IsString()
  @Matches(AUTH_CODE_6_DIGITS_REGEX)
  code!: string;

  @ApiProperty({
    description: 'Nouveau mot de passe (politique GUC).',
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
 * Corps OpenAPI de `POST /v1/auth/mfa/challenge`.
 */
export class MfaChallengeRequest {
  @ApiProperty({
    description:
      'UUID de l’utilisateur (retourné par `login` 401 requiresMfa).',
    format: 'uuid',
  })
  @IsString()
  userId!: string;

  @ApiPropertyOptional({
    description: 'Code TOTP (exactement un de totpCode/recoveryCode).',
    example: '123456',
    pattern: '^[0-9]{6}$',
  })
  @IsOptional()
  @IsString()
  @Matches(AUTH_CODE_6_DIGITS_REGEX)
  totpCode?: string;

  @ApiPropertyOptional({
    description: 'Code de secours (exactement un de totpCode/recoveryCode).',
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
  @ApiPropertyOptional({
    description: 'Motif journalisé dans `user_sessions.revocation_reason`.',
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

/**
 * Classe body pour OpenAPI du login par slug.
 */
export class LoginWithOrgRequest {
  @ApiPropertyOptional({ format: 'email', example: 'amina@example.cm' })
  email?: string;

  @ApiPropertyOptional({ example: '+237655000000' })
  phoneE164?: string;

  @ApiProperty({ example: 'correct horse battery staple' })
  password!: string;

  @ApiPropertyOptional({ example: '123456' })
  mfaCode?: string;
}

/**
 * Classe body pour OpenAPI du register par slug.
 */
export class RegisterForOrgRequest {
  @ApiProperty({ example: 'Amina Fotso' })
  fullName!: string;

  @ApiPropertyOptional({ format: 'email' })
  email?: string;

  @ApiPropertyOptional({ example: '+237655000000' })
  phoneE164?: string;

  @ApiProperty({ example: 'correct horse battery staple' })
  password!: string;

  @ApiProperty({ enum: ['fr', 'en', 'es', 'pt', 'ar'] })
  locale!: 'fr' | 'en' | 'es' | 'pt' | 'ar';

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  acceptedConsents!: Array<{
    consent: 'terms_of_use' | 'personal_data_processing';
    documentVersion: string;
  }>;
}

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS DE RÉPONSE — OPENAPI UNIQUEMENT
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Les réponses ne sont pas validées par Zod au runtime (elles sont
// produites par les use-cases). Ces classes servent à documenter
// `@ApiResponse({ type: … })` et à générer le SDK client.

/**
 * Réponse de `POST /v1/auth/login` — succès.
 *
 * ⚠️ Le jeton de session n'est **jamais** dans le body — il est posé
 * en `Set-Cookie: <cookieName>=…; HttpOnly; Secure; SameSite=Lax`.
 */
export class LoginResponse {
  @ApiProperty({
    description: 'Utilisateur authentifié (sans champ sensible).',
    example: {
      id: '00000000-0000-4000-8000-000000000000',
      fullName: 'Amina Fotso',
      email: 'amina@example.cm',
      status: 'active',
      locale: 'fr',
    },
  })
  user!: object;

  @ApiProperty({
    description: 'Session créée (métadonnées, sans `token_hash`).',
    example: {
      id: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-06-01T10:00:00.000Z',
      expiresAt: '2026-06-02T10:00:00.000Z',
      isCurrent: true,
    },
  })
  session!: object;
}

/**
 * Réponse de `POST /v1/auth/login` — quand un TOTP est requis.
 *
 * Statut HTTP : 401. Le client doit re-poster avec `mfaCode` (ou
 * utiliser `POST /v1/auth/mfa/challenge`).
 */
export class MfaRequiredResponse {
  @ApiProperty({ example: 'https://guc.cm/errors/auth-mfa-required' })
  type!: string;

  @ApiProperty({ example: 'Code MFA requis' })
  title!: string;

  @ApiProperty({ example: 401 })
  status!: number;

  @ApiProperty({
    description: 'Instruction pour le client.',
    example: 'Un second facteur est requis. Re-poster avec `mfaCode`.',
  })
  detail!: string;

  @ApiProperty({ example: 'auth.mfa_required' })
  code!: string;

  @ApiProperty({
    description: 'Indicateur client : un code MFA est attendu.',
    example: true,
  })
  requiresMfa!: boolean;
}

/**
 * Forme minimale de l'utilisateur retourné par `POST /v1/auth/register`
 * et `POST /v1/auth/register/:slug`. Pas de session créée à ce stade —
 * le compte est `pending_verification` et le client doit `verify-contact`
 * puis `login` pour obtenir un cookie.
 *
 * ⚠️ Ne contient AUCUN champ sensible (`passwordHash`, `emailVerifiedAt`,
 *    etc.) — c'est un sous-ensemble volontairement réduit de
 *    `UserResponse` (users.service).
 */
export class RegisterUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Amina Fotso' })
  fullName!: string;

  @ApiPropertyOptional({
    nullable: true,
    format: 'email',
    example: 'amina@example.cm',
  })
  email!: string | null;

  @ApiPropertyOptional({ nullable: true, example: '+237655000000' })
  phoneE164!: string | null;

  @ApiProperty({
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
 * Réponse de `POST /v1/auth/register` — succès.
 *
 * ⚠️ Les codes de vérification en clair (`challenges[].code`) sont
 * retournés UNIQUEMENT en environnement de développement. En production,
 * ils sont envoyés par le gateway SMS/email (Phase 4) et absents du body.
 */
export class RegisterResponse {
  @ApiProperty({
    description: 'Utilisateur créé (`status: pending_verification`).',
    example: {
      id: '00000000-0000-4000-8000-000000000000',
      fullName: 'Amina Fotso',
      email: 'amina@example.cm',
      phoneE164: null,
      status: 'pending_verification',
    },
  })
  user!: RegisterUserDto;

  @ApiPropertyOptional({
    description:
      'Codes de vérification en clair (dev uniquement — à supprimer ' +
      'en production).',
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
 * Réponse de `POST /v1/auth/verify-contact` — succès.
 */
export class VerifyContactResponse {
  @ApiProperty({ example: true })
  verified!: boolean;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({
    description: 'Vrai si l’utilisateur était déjà `active`.',
    example: false,
  })
  alreadyActive!: boolean;

  @ApiProperty({ enum: ['email', 'phone'] })
  channel!: 'email' | 'phone';
}

/**
 * Réponse de `POST /v1/auth/password-reset/request`.
 *
 * Toujours `{ ok: true }` — anti-énumération.
 */
export class PasswordResetRequestResponse {
  @ApiProperty({ example: true })
  ok!: true;
}

/**
 * Réponse de `POST /v1/auth/password-reset/confirm` — succès.
 */
export class PasswordResetConfirmResponse {
  @ApiProperty({ example: true })
  ok!: true;
}

/**
 * Réponse de `POST /v1/auth/logout`.
 *
 * `revoked: false` si la session était déjà révoquée/introuvable —
 * idempotence stricte (le client peut double-cliquer).
 */
export class LogoutResponse {
  @ApiProperty({
    description: 'Vrai si une ligne `user_sessions` a été révoquée.',
    example: true,
  })
  revoked!: boolean;
}

/**
 * Réponse de `POST /v1/auth/mfa/challenge` — succès.
 *
 * Cookie de session posé. Body contient les métadonnées de session.
 */
export class MfaChallengeResponse {
  @ApiProperty({
    description: 'Session créée — cookie httpOnly posé.',
    example: {
      id: '11111111-1111-4111-8111-111111111111',
      createdAt: '2026-06-01T10:00:00.000Z',
      expiresAt: '2026-06-02T10:00:00.000Z',
      isCurrent: true,
    },
  })
  session!: object;
}

/**
 * Organisation telle qu'exposée dans les réponses login/register par slug.
 * Champs marketables uniquement (via `v_public_organizations`).
 */
export class OrganizationContextDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'acme-cm' }) slug!: string;
  @ApiProperty({ example: 'Acme SARL' }) displayName!: string;
  @ApiPropertyOptional({ nullable: true }) logoUrl!: string | null;
}

/**
 * Réponse de `POST /v1/auth/login/:slug`.
 *
 * Étend la forme de `LoginResponse` avec le contexte organisationnel.
 *
 * - `isStaff` : l'utilisateur est membre staff de l'organisation
 *   (organization_memberships actif).
 * - `isCustomer` : l'utilisateur est client/fournisseur de l'organisation
 *   (business_parties.user_id non null, non archivé).
 * - `needsOnboarding` : `true` s'il n'est ni staff ni client — le frontend
 *   peut proposer `POST /v1/me/business-parties/join` (module
 *   organizations, à venir).
 */
export class LoginWithOrganizationResponse extends LoginResponse {
  @ApiProperty({ type: OrganizationContextDto })
  organization!: OrganizationContextDto;

  @ApiProperty({ description: 'Vrai si membre staff (accès backoffice).' })
  isStaff!: boolean;

  @ApiProperty({ description: 'Vrai si client/fournisseur (accès portail).' })
  isCustomer!: boolean;

  @ApiProperty({
    description:
      'Vrai si ni staff ni client — proposer « Rejoindre l’organisation ».',
  })
  needsOnboarding!: boolean;
}

/**
 * Réponse de `POST /v1/auth/register/:slug`.
 *
 * Étend `RegisterResponse` avec :
 *   - l'organisation cible
 *   - l'ID de la `business_party` créée (pour traçabilité côté client)
 */
export class RegisterForOrgResponse extends RegisterResponse {
  @ApiProperty({ type: OrganizationContextDto })
  organization!: OrganizationContextDto;

  @ApiProperty({
    format: 'uuid',
    description: 'UUID de la `business_party` liée au nouveau compte.',
  })
  businessPartyId!: string;
}
