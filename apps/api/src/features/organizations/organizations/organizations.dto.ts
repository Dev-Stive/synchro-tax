/**
 * Rôle : Schémas Zod (source de vérité runtime) + classes class-validator
 * (documentation OpenAPI uniquement) de la table `organizations`.
 *
 * ⚠️ **Périmètre strict** : ce fichier ne contient QUE les DTOs **admin**
 * de la feature `organizations` — c'est-à-dire les opérations qui
 * modifient l'organisation elle-même (profil fiscal, branding visuel,
 * publication marketplace). Les DTOs **publics** (exposés dans les
 * réponses `login` / `register` par slug) vivent dans
 * `features/auth/auth.dto.ts` — **importer** `OrganizationContextDto`
 * depuis là-bas, ne PAS dupliquer.
 *
 * ⚠️ **Aucun schéma de création** : la création d'une organisation passe
 *    exclusivement par `CreateOrganizationUseCase` (Vague 4). L'input du
 *    use-case est un type interne, pas un body HTTP direct. Seules les
 *    opérations `GET / PATCH / POST-publish` sont couvertes ici.
 *
 * ⚠️ **Immuables après création** : `kind`, `countryCode`, `baseCurrency`.
 *    Ces champs ne figurent dans AUCUN schéma `Update`. Pour les modifier,
 *    il faut fermer et recréer l'organisation (traçabilité fiscale).
 *
 * ⚠️ **`rowVersion` n'est jamais accepté en écriture** — les mutations
 *    admin sont rares et sérialisées par `AuditInterceptor` (pas de verrou
 *    optimiste sur cette table). Il est exposé en lecture seule dans
 *    `OrganizationResponse` pour permettre au frontend de détecter une
 *    modification concurrente (affichage seulement).
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité)
 *   - `@nestjs/swagger` (ApiProperty / ApiPropertyOptional — OpenAPI)
 *   - `class-validator` (validation déclarative OpenAPI uniquement)
 *   - `class-transformer` (`@Type` pour `ValidateNested`)
 *   - `apps/api/src/features/auth/auth.dto.ts` (`OrganizationContextDto`)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * À respecter :
 *   - **Zod = source de vérité runtime.** `ZodValidationPipe` valide
 *     avec les schémas ; les classes `Request`/`Response` ne servent
 *     qu'à la génération OpenAPI (`@ApiBody` / `@ApiResponse`).
 *   - Tous les corps Zod sont `.strict()` — un champ inconnu → 400.
 *   - URLs (logo, cover, website, loginBackground) : **`https://` obligatoire**
 *     (CHECK `organizations_*_url_check`, migration 0024).
 *   - `contactEmail` : normalisé `.toLowerCase()` + regex minimale alignée
 *     sur `organizations_contact_email_check`.
 *   - `contactPhone` : format **E.164** strict (`+[1-9][0-9]{7,14}`).
 *   - `theme` : objet JSONB validé côté Zod (couleurs hex 6 digits,
 *     enums `fontFamily` / `borderRadius`). Le CHECK DB ne vérifie que
 *     `jsonb_typeof(theme) = 'object'` et `pg_column_size(theme) ≤ 4096`.
 *   - Ne JAMAIS exposer : `rowVersion` (écriture), `createdBy` (déduit
 *     côté serveur), `kind` / `countryCode` / `baseCurrency` (immuables).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0013_cemac_multicountry`
 *   - `0024_organization_marketplace`
 */

import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';
import { FiscalYearResponse } from '../fiscal-years/fiscal-years.dto';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES (regexes + énumérations)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Regex slug d'organisation — alignée sur `organizations_slug_check`
 * (migration 0024). Format : `[a-z0-9]`, puis 1 à 60 caractères
 * `[a-z0-9-]`, puis `[a-z0-9]`. Refuse les majuscules, les underscores,
 * les tirets en début/fin.
 *
 * @example
 *   'acme-cm'      ✓
 *   'a-b'          ✓
 *   'Acme-CM'      ✗ (majuscules)
 *   '-acme'        ✗ (tiret en début)
 */
export const ORG_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,60}[a-z0-9]$/;

/**
 * Regex email de contact — alignée sur `organizations_contact_email_check`
 * (migration 0024). Volontairement minimaliste (RFC 5322 complet est
 * trop permissif pour une validation d'entrée).
 */
export const ORG_EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Regex téléphone E.164 — alignée sur `organizations_contact_phone_check`
 * (migration 0024). `+` obligatoire, premier chiffre 1–9, longueur
 * totale 8 à 15 chiffres.
 */
export const ORG_PHONE_E164_REGEX = /^\+[1-9][0-9]{7,14}$/;

/**
 * Préfixe HTTPS — utilisé pour valider les URLs de branding en Zod.
 * (PostgreSQL ne sait pas valider `https://` avec un regex simple,
 * on délègue au CHECK `~ '^https://'` côté DB.)
 */
export const ORG_HTTPS_URL_REGEX = /^https:\/\//;

/**
 * Enum PostgreSQL `organization_kind` (migration 0003).
 *
 * - `individual` : personne physique. `legalName` = nom de la personne.
 * - `legal_entity` : personne morale. `legalName` = dénomination sociale.
 *
 * ⚠️ **Immuable après création.** Modifier ce champ changerait les
 *    obligations fiscales et comptables de l'organisation — interdit.
 */
export const ORGANIZATION_KINDS = ['individual', 'legal_entity'] as const;
export type OrganizationKind = (typeof ORGANIZATION_KINDS)[number];

/**
 * Enum PostgreSQL `verification_status` (migration 0003).
 *
 * - `to_complete`   : dossier à compléter (défaut à la création).
 * - `in_verification` : contrôle en cours (review manuelle ou API).
 * - `verified`      : vérifié — `verified_at` non null (contrainte DB).
 * - `to_correct`    : éléments à corriger après un contrôle en échec.
 * - `suspended`     : accès suspendu (fraude suspectée, décision admin).
 *
 * Les transitions autorisées sont contrôlées par le trigger
 * `organizations_verification_transition` via `state_transitions`.
 * Ce use-case ne les modifie PAS directement — il utilise
 * `VerifyIdentifierUseCase` (Vague 4) qui orchestre la transition.
 */
export const VERIFICATION_STATUSES = [
  'to_complete',
  'in_verification',
  'verified',
  'to_correct',
  'suspended',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/**
 * Familles de polices acceptées dans le thème JSONB (migration 0024).
 * Les valeurs correspondent aux polices installées côté web
 * (`apps/web/app/fonts`).
 */
export const THEME_FONT_FAMILIES = [
  'inter',
  'manrope',
  'geist',
  'system-ui',
] as const;
export type ThemeFontFamily = (typeof THEME_FONT_FAMILIES)[number];

/**
 * Valeurs de `borderRadius` acceptées dans le thème JSONB. Correspondent
 * aux tokens de design (`none` = pas d'arrondi, `full` = pilule).
 */
export const THEME_BORDER_RADII = ['none', 'sm', 'md', 'lg', 'full'] as const;
export type ThemeBorderRadius = (typeof THEME_BORDER_RADII)[number];

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — SOURCE DE VÉRITÉ RUNTIME
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Thème JSONB des pages de connexion personnalisées (migration 0024).
 *
 * Toutes les clés sont optionnelles. Le frontend applique les valeurs
 * par défaut si absentes (couleur GUC bleue `#2563eb`, radius `md`,
 * police `inter`). Un objet vide `{}` correspond au branding neutre.
 *
 * ⚠️ Le CHECK DB (`organizations_theme_check`) ne valide QUE le type
 *    JSONB et la taille (≤ 4 096 octets). **La validation sémantique
 *    vit ici, dans Zod** — un thème avec `primaryColor: 'red'` serait
 *    accepté par PostgreSQL mais refusé côté API. C'est volontaire :
 *    la table reste agnostique, le contrat API est strict.
 *
 * @example
 *   {
 *     primaryColor: '#2563eb',
 *     fontFamily: 'inter',
 *     borderRadius: 'md'
 *   }
 */
export const ThemeSchema = z
  .object({
    primaryColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Couleur hex 6 digits attendue')
      .optional(),
    secondaryColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Couleur hex 6 digits attendue')
      .optional(),
    accentColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Couleur hex 6 digits attendue')
      .optional(),
    fontFamily: z.enum(THEME_FONT_FAMILIES).optional(),
    borderRadius: z.enum(THEME_BORDER_RADII).optional(),
  })
  .strict();

export type ThemeDto = z.infer<typeof ThemeSchema>;

/**
 * Corps de `PATCH /v1/organizations/:organizationId` — mise à jour
 * partielle du profil fiscal de base.
 *
 * Tous les champs sont optionnels : un `PATCH` avec `{}` retourne 200
 * et l'état inchangé (idempotence stricte).
 *
 * ⚠️ **Champs immuables absents** : `kind`, `countryCode`,
 *    `baseCurrency`, `createdBy` — aucune colonne correspondante dans
 *    le schéma `Update`. Une tentative de les passer → 400 (`.strict()`).
 *
 * ⚠️ **`taxCentreId` sans `taxAuthorityId`** : refusé par le CHECK
 *    `organizations_tax_centre_needs_authority`. Le Zod ne peut pas
 *    détecter ce cas isolément (il faut connaître l'état actuel de la
 *    ligne) — le service vérifie avant l'UPDATE.
 */
export const UpdateOrganizationSchema = z
  .object({
    legalName: z.string().trim().min(2).max(250).optional(),
    tradeName: z.string().trim().min(1).max(250).nullable().optional(),
    sector: z.string().trim().max(120).nullable().optional(),
    region: z.string().trim().max(120).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    address: z.string().trim().max(500).nullable().optional(),
    fiscalYearStartMonth: z.number().int().min(1).max(12).optional(),
    requireDeclarationReview: z.boolean().optional(),
    taxAuthorityId: z.uuid().nullable().optional(),
    taxCentreId: z.uuid().nullable().optional(),
  })
  .strict();

export type UpdateOrganizationDto = z.infer<typeof UpdateOrganizationSchema>;

/**
 * Corps de `PATCH /v1/organizations/:organizationId/branding` — branding
 * visuel (logo, cover) et personnalisation des pages de connexion
 * (hero, fond, thème).
 *
 * ⚠️ **`slug`** : si fourni et déjà pris par une autre organisation,
 *    l'index unique `organizations_slug_key` renvoie SQLSTATE 23505 →
 *    le filtre global le mappe en 409 Conflict. **`slug` null n'est
 *    autorisé que si `is_marketplace_public = false`** (CHECK
 *    `organizations_public_needs_slug`).
 *
 * ⚠️ **Toutes les URLs doivent être HTTPS** — le CHECK DB le vérifie
 *    (`~ '^https://'`), mais Zod échoue plus tôt avec un message clair
 *    côté client.
 */
export const UpdateOrganizationBrandingSchema = z
  .object({
    slug: z.string().regex(ORG_SLUG_REGEX).nullable().optional(),
    logoUrl: z.string().regex(ORG_HTTPS_URL_REGEX).nullable().optional(),
    coverUrl: z.string().regex(ORG_HTTPS_URL_REGEX).nullable().optional(),
    websiteUrl: z.string().regex(ORG_HTTPS_URL_REGEX).nullable().optional(),
    contactEmail: z
      .string()
      .trim()
      .toLowerCase()
      .regex(ORG_EMAIL_REGEX)
      .nullable()
      .optional(),
    contactPhone: z.string().regex(ORG_PHONE_E164_REGEX).nullable().optional(),
    shortDescription: z.string().trim().max(200).nullable().optional(),
    longDescription: z.string().max(20_000).nullable().optional(),
    loginHeroText: z.string().trim().max(300).nullable().optional(),
    loginBackgroundUrl: z
      .string()
      .regex(ORG_HTTPS_URL_REGEX)
      .nullable()
      .optional(),
    theme: ThemeSchema.nullable().optional(),
  })
  .strict();

export type UpdateOrganizationBrandingDto = z.infer<
  typeof UpdateOrganizationBrandingSchema
>;

/**
 * Corps de `POST /v1/organizations/:organizationId/publish` — bascule
 * la visibilité publique dans la marketplace (migration 0024).
 *
 * Le trigger `organizations_marketplace_publish_guard` maintient
 * automatiquement `marketplace_published_at` (now() à la publication,
 * NULL à la dépublication). Le client n'a pas à gérer cette date.
 *
 * ⚠️ **Publication idempotente** : publier une org déjà publique ne
 *    change pas `marketplace_published_at` (le trigger ne se déclenche
 *    que sur transition false → true).
 */
export const PublishOrganizationSchema = z
  .object({
    publish: z.boolean(),
    isFeatured: z.boolean().default(false),
    sortOrder: z.number().int().min(0).max(32767).default(0),
  })
  .strict();

export type PublishOrganizationDto = z.infer<typeof PublishOrganizationSchema>;

/**
 * Filtres de `GET /v1/organizations` — réservé aux admins plateforme
 * (`platform.manage_users`). Pagination keyset `(created_at DESC, id DESC)`.
 *
 * ⚠️ **`q`** : ILIKE sur `legal_name` + `trade_name` + `sector`. Sans
 *    index trigram en dev — scan séquentiel acceptable jusqu'à ~50k
 *    lignes. Ajouter un index GIN trigram en Phase 6 si nécessaire.
 */
export const ListOrganizationsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(200).default(50),
    cursor: z.uuid().optional(),
    kind: z.enum(ORGANIZATION_KINDS).optional(),
    verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    q: z.string().trim().min(1).max(100).optional(),
    includeClosed: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .default(false),
  })
  .strict();

export type ListOrganizationsQuery = z.infer<
  typeof ListOrganizationsQuerySchema
>;

/**
 * Corps de `POST /v1/organizations`.
 *
 * Crée une organisation contribuable. Le use-case
 * `CreateOrganizationUseCase` effectue ensuite deux INSERT :
 * `organizations` (toujours) + `fiscal_years` (opt-in via
 * `createDefaultFiscalYear`).
 *
 * ⚠️ **Champs immuables après création** : `kind`, `countryCode`,
 *    `baseCurrency`. Ces trois champs ne figurent dans AUCUN schéma
 *    `Update` — pour les modifier, il faut fermer et recréer
 *    l'organisation (traçabilité fiscale OHADA).
 *
 * ⚠️ **`baseCurrency`** : le CHECK FK vers `currencies(code)` rejette
 *    toute devise non chargée en base. Au lancement, seule `XAF` est
 *    active (D-019) — le service peut ajouter une validation métier
 *    supplémentaire pour n'autoriser que les devises `is_enabled=true`.
 *
 * ⚠️ **`createDefaultFiscalYear`** (défaut `true` via Zod) : créer un
 *    exercice fiscal pour l'année courante. Passer `false` pour un
 *    bootstrap « coquille vide » (migration, création manuelle de
 *    l'exercice via l'UI).
 */
export const CreateOrganizationSchema = z
  .object({
    kind: z.enum(ORGANIZATION_KINDS),
    legalName: z
      .string()
      .trim()
      .min(2, 'Dénomination légale trop courte (min 2 caractères)')
      .max(250, 'Dénomination légale trop longue (max 250 caractères)'),
    tradeName: z
      .string()
      .trim()
      .min(1, 'Nom commercial trop court (min 1 caractère)')
      .max(250, 'Nom commercial trop long (max 250 caractères)')
      .nullable()
      .optional(),
    sector: z.string().trim().max(120).nullable().optional(),
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}$/, 'Code pays ISO 3166-1 alpha-2 attendu'),
    region: z.string().trim().max(120).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    address: z.string().trim().max(500).nullable().optional(),
    baseCurrency: z
      .string()
      .regex(/^[A-Z]{3}$/, 'Devise ISO 4217 attendue (3 lettres)'),
    createDefaultFiscalYear: z.boolean().optional(),
  })
  .strict();

export type CreateOrganizationDto = z.infer<typeof CreateOrganizationSchema>;

/**
 * Corps de `DELETE /v1/organizations/:organizationId` — soft-close avec
 * motif optionnel.
 *
 * ⚠️ **Terminal** : une fois fermée, l'organisation est définitivement
 *    inaccessible (RLS filtre `closed_at IS NULL`). Aucune réouverture
 *    n'est supportée. Le motif est **persisté** dans
 *    `organizations.closed_reason` + **journalisé** dans `audit_events`.
 *
 * ⚠️ **Cascade** : la fermeture révoque automatiquement :
 *    - `organization_identifiers` (trigger `organizations_close_identifiers`)
 *    - invitations pending (trigger `organizations_close_pending_invitations`)
 *    Les memberships et grants restent en l'état (traçabilité) mais
 *    deviennent inaccessibles (RLS filtre les orgs fermées).
 */
export const SoftCloseOrganizationSchema = z
  .object({
    reason: z.string().trim().min(3).max(500).optional(),
  })
  .strict();

export type SoftCloseOrganizationDto = z.infer<
  typeof SoftCloseOrganizationSchema
>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — CORPS DE REQUÊTE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps OpenAPI de `POST /v1/organizations`.
 *
 * Miroir de `CreateOrganizationSchema` pour Swagger.
 */
export class CreateOrganizationRequest {
  @ApiProperty({
    description:
      'Nature juridique : personne physique (`individual`) ou ' +
      'personne morale (`legal_entity`). **Immuable après création.**',
    enum: ORGANIZATION_KINDS,
    example: 'legal_entity',
  })
  @IsIn(ORGANIZATION_KINDS)
  kind!: (typeof ORGANIZATION_KINDS)[number];

  @ApiProperty({
    description:
      "Dénomination légale (2–250 chars). Pour `kind=individual`, c'est " +
      'le nom de la personne.',
    minLength: 2,
    maxLength: 250,
    example: 'Acme SARL',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(250)
  legalName!: string;

  @ApiPropertyOptional({
    description: 'Nom commercial. `null` si non renseigné.',
    nullable: true,
    minLength: 1,
    maxLength: 250,
    example: 'Acme Distribution',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  tradeName?: string | null;

  @ApiPropertyOptional({
    description: "Secteur d'activité. `null` si non renseigné.",
    nullable: true,
    maxLength: 120,
    example: 'Agroalimentaire',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  sector?: string | null;

  @ApiProperty({
    description:
      'Code pays ISO 3166-1 alpha-2. **Immuable après création.** ' +
      'Détermine la devise par défaut et les obligations fiscales.',
    pattern: '^[A-Z]{2}$',
    example: 'CM',
  })
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode!: string;

  @ApiPropertyOptional({
    description: 'Région administrative. `null` si non renseigné.',
    nullable: true,
    maxLength: 120,
    example: 'Centre',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  region?: string | null;

  @ApiPropertyOptional({
    description: 'Ville. `null` si non renseigné.',
    nullable: true,
    maxLength: 120,
    example: 'Yaoundé',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string | null;

  @ApiPropertyOptional({
    description: 'Adresse postale complète. `null` si non renseigné.',
    nullable: true,
    maxLength: 500,
    example: '12 rue de la Réunification',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @ApiProperty({
    description:
      'Devise de référence (ISO 4217). **Immuable après création.** ' +
      'Au lancement, seule `XAF` est active (D-019).',
    pattern: '^[A-Z]{3}$',
    example: 'XAF',
  })
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  baseCurrency!: string;

  @ApiPropertyOptional({
    description:
      "Créer un exercice fiscal pour l'année courante (défaut `true`). " +
      'Passer `false` pour un bootstrap sans exercice (migration, setup ' +
      "manuel via l'UI).",
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  createDefaultFiscalYear?: boolean;
}

export class SoftCloseOrganizationRequest {
  @ApiPropertyOptional({
    description:
      'Motif de la fermeture (3–500 caractères). Persisté dans ' +
      '`organizations.closed_reason` et journalisé dans `audit_events`.',
    minLength: 3,
    maxLength: 500,
    example: 'Cessation d’activité — clôture volontaire',
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason?: string;
}

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Ces classes NE SONT PAS utilisées pour la validation runtime. Elles
//    documentent uniquement les réponses de l'API pour Swagger et la
//    génération du SDK client.

/**
 * Réponse d'une organisation — `GET /v1/organizations/:id`.
 *
 * Contient **toutes** les colonnes de la table `organizations`
 * (0003 + 0024). Les champs `rowVersion` et `createdBy` sont exposés
 * en lecture seule pour le debugging frontend.
 */
export class OrganizationResponse {
  @ApiProperty({
    description: "UUID de l'organisation (clé primaire).",
    format: 'uuid',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  id!: string;

  @ApiProperty({
    description:
      'Nature juridique : personne physique (`individual`) ou ' +
      'personne morale (`legal_entity`). **Immuable après création.**',
    enum: ORGANIZATION_KINDS,
    example: 'legal_entity',
  })
  kind!: OrganizationKind;

  @ApiProperty({
    description:
      "Dénomination légale. Pour `kind=individual`, c'est le nom " +
      'de la personne (donnée personnelle). 2 à 250 caractères.',
    minLength: 2,
    maxLength: 250,
    example: 'Acme SARL',
  })
  legalName!: string;

  @ApiPropertyOptional({
    description:
      'Nom commercial (enseigne). Optionnel — `null` si non renseigné. ' +
      '1 à 250 caractères.',
    nullable: true,
    minLength: 1,
    maxLength: 250,
    example: 'Acme Distribution',
  })
  tradeName!: string | null;

  @ApiPropertyOptional({
    description: "Secteur d'activité (texte libre ≤ 120 chars).",
    nullable: true,
    maxLength: 120,
    example: 'Agroalimentaire',
  })
  sector!: string | null;

  @ApiProperty({
    description:
      'Code pays ISO 3166-1 alpha-2. **Immuable après création.** ' +
      'Détermine la devise par défaut et les obligations fiscales.',
    example: 'CM',
    pattern: '^[A-Z]{2}$',
  })
  countryCode!: string;

  @ApiPropertyOptional({
    description: 'Région administrative (texte libre ≤ 120 chars).',
    nullable: true,
    maxLength: 120,
    example: 'Centre',
  })
  region!: string | null;

  @ApiPropertyOptional({
    description:
      'Ville (donnée personnelle si `kind=individual`). ≤ 120 chars.',
    nullable: true,
    maxLength: 120,
    example: 'Yaoundé',
  })
  city!: string | null;

  @ApiPropertyOptional({
    description: 'Adresse postale complète. ≤ 500 chars. Donnée personnelle.',
    nullable: true,
    maxLength: 500,
    example: '12 rue de la Réunification, Bastos',
  })
  address!: string | null;

  @ApiProperty({
    description:
      'Devise de référence (code ISO 4217). **Immuable après création.** ' +
      'Au lancement, seule `XAF` est autorisée (D-019).',
    example: 'XAF',
    pattern: '^[A-Z]{3}$',
  })
  baseCurrency!: string;

  @ApiProperty({
    description:
      'Statut de vérification du profil fiscal. Les transitions sont ' +
      'contrôlées par `state_transitions` (trigger DB).',
    enum: VERIFICATION_STATUSES,
    example: 'verified',
  })
  verificationStatus!: VerificationStatus;

  @ApiPropertyOptional({
    description:
      'Date de la dernière vérification réussie. `null` si jamais vérifié.',
    format: 'date-time',
    nullable: true,
    example: '2026-03-15T10:30:00.000Z',
  })
  verifiedAt!: string | null;

  @ApiProperty({
    description:
      "Si `true`, toute déclaration exige l'approbation d'une personne " +
      'différente du préparateur (principe des quatre yeux).',
    example: false,
  })
  requireDeclarationReview!: boolean;

  @ApiProperty({
    description:
      "UUID de l'utilisateur ayant créé l'organisation. Jamais exposé " +
      'en écriture.',
    format: 'uuid',
  })
  createdBy!: string;

  @ApiProperty({
    description: 'Date et heure de création (UTC).',
    format: 'date-time',
    example: '2026-01-15T08:00:00.000Z',
  })
  createdAt!: string;

  @ApiProperty({
    description: 'Date et heure de la dernière modification (UTC).',
    format: 'date-time',
    example: '2026-03-15T10:30:00.000Z',
  })
  updatedAt!: string;

  @ApiPropertyOptional({
    description:
      "Date de fermeture logique de l'organisation. `null` si active.",
    format: 'date-time',
    nullable: true,
  })
  closedAt!: string | null;

  @ApiPropertyOptional({
    description: 'UUID de l’utilisateur ayant fermé l’organisation.',
    format: 'uuid',
    nullable: true,
  })
  closedBy!: string | null;

  @ApiPropertyOptional({
    description: 'Motif de la fermeture (3–500 chars). `null` si active.',
    nullable: true,
    maxLength: 500,
  })
  closedReason!: string | null;

  @ApiPropertyOptional({
    description: "UUID de l'administration fiscale compétente (DGI, etc.).",
    format: 'uuid',
    nullable: true,
  })
  taxAuthorityId!: string | null;

  @ApiPropertyOptional({
    description:
      'UUID du centre de rattachement fiscal (CDI, CGE, etc.). ' +
      "Ne peut être renseigné que si `taxAuthorityId` l'est aussi.",
    format: 'uuid',
    nullable: true,
  })
  taxCentreId!: string | null;

  @ApiProperty({
    description:
      "Mois de début de l'exercice fiscal (1 = janvier, 12 = décembre).",
    minimum: 1,
    maximum: 12,
    example: 1,
  })
  fiscalYearStartMonth!: number;

  @ApiPropertyOptional({
    description:
      "UUID du plan comptable de l'organisation. `null` tant qu'aucun " +
      "plan validé n'a été assigné.",
    format: 'uuid',
    nullable: true,
  })
  accountPlanId!: string | null;

  @ApiProperty({
    description:
      'Version de la ligne, incrémentée à chaque modification (trigger DB). ' +
      'Utilisable côté frontend pour détecter une édition concurrente.',
    example: 3,
  })
  rowVersion!: number;

  // ── Branding & marketplace (migration 0024) ─────────────────────────

  @ApiPropertyOptional({
    description:
      'Slug URL-safe unique (marketplace + sous-domaines). Requis si ' +
      '`isMarketplacePublic = true`.',
    nullable: true,
    pattern: ORG_SLUG_REGEX.source,
    example: 'acme-cm',
  })
  slug!: string | null;

  @ApiPropertyOptional({
    description:
      'URL HTTPS du logo (Supabase Storage). Affiché dans la marketplace ' +
      'et les pages de connexion personnalisées.',
    nullable: true,
    format: 'uri',
  })
  logoUrl!: string | null;

  @ApiPropertyOptional({
    description:
      "URL HTTPS de l'image de couverture (bannière marketplace + page " +
      'de connexion).',
    nullable: true,
    format: 'uri',
  })
  coverUrl!: string | null;

  @ApiPropertyOptional({
    description: "URL HTTPS du site officiel de l'organisation.",
    nullable: true,
    format: 'uri',
  })
  websiteUrl!: string | null;

  @ApiPropertyOptional({
    description:
      "Email de contact public de l'organisation (commercial, pas " +
      'personnel au sens RGPD sauf si `kind=individual`).',
    nullable: true,
    format: 'email',
  })
  contactEmail!: string | null;

  @ApiPropertyOptional({
    description: 'Téléphone de contact public (E.164).',
    nullable: true,
    example: '+237655000000',
  })
  contactPhone!: string | null;

  @ApiPropertyOptional({
    description: 'Accroche marketing (max 200 caractères).',
    nullable: true,
    maxLength: 200,
    example: 'Leader agroalimentaire au Cameroun depuis 2008.',
  })
  shortDescription!: string | null;

  @ApiPropertyOptional({
    description:
      'Description longue (markdown) affichée sur la page marketplace.',
    nullable: true,
    maxLength: 20_000,
  })
  longDescription!: string | null;

  @ApiPropertyOptional({
    description:
      "Texte d'accroche affiché sur les pages de connexion personnalisées.",
    nullable: true,
    maxLength: 300,
    example: 'Bienvenue chez Acme — connectez-vous à votre espace.',
  })
  loginHeroText!: string | null;

  @ApiPropertyOptional({
    description:
      "URL HTTPS de l'image de fond des pages de connexion/inscription.",
    nullable: true,
    format: 'uri',
  })
  loginBackgroundUrl!: string | null;

  @ApiProperty({
    description:
      'Thème JSONB des pages de connexion : couleurs, police, radius. ' +
      'Objet vide `{}` = branding neutre.',
    type: Object,
    example: { primaryColor: '#2563eb', fontFamily: 'inter' },
  })
  theme!: Record<string, unknown>;

  @ApiProperty({
    description:
      "Vrai si l'organisation est visible dans la marketplace publique.",
    example: false,
  })
  isMarketplacePublic!: boolean;

  @ApiProperty({
    description:
      "Vrai si l'organisation est mise en avant dans la marketplace.",
    example: false,
  })
  isFeatured!: boolean;

  @ApiProperty({
    description:
      "Ordre d'affichage dans la marketplace (petites valeurs d'abord).",
    minimum: 0,
    maximum: 32767,
    example: 100,
  })
  sortOrder!: number;

  @ApiPropertyOptional({
    description:
      'Date de première publication dans la marketplace. Maintenue ' +
      'automatiquement par le trigger `organizations_marketplace_publish_guard`.',
    format: 'date-time',
    nullable: true,
  })
  marketplacePublishedAt!: string | null;
}

/**
 * Réponse de `POST /v1/organizations` — succès.
 *
 * Contient les deux entités créées :
 *   - `organization` : la row complète mappée (toutes les colonnes de
 *     `organizations`, 0003 + 0024)
 *   - `fiscalYear` : l'exercice fiscal initial, ou `null` si
 *     `createDefaultFiscalYear = false`
 */
export class CreateOrganizationResponse {
  @ApiProperty({
    description: "L'organisation créée (row complète mappée).",
    type: OrganizationResponse,
  })
  organization!: OrganizationResponse;

  @ApiPropertyOptional({
    description:
      "L'exercice fiscal initial créé pour l'année courante. " +
      '`null` si `createDefaultFiscalYear = false`.',
    type: FiscalYearResponse,
    nullable: true,
  })
  fiscalYear!: FiscalYearResponse | null;
}

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — CORPS DE REQUÊTE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps OpenAPI de `PATCH /v1/organizations/:organizationId`.
 *
 * Miroir de `UpdateOrganizationSchema` pour Swagger. Tous les champs
 * sont optionnels (patch partiel). Les décorateurs `@Is*` sont en
 * notation verticale pour la lisibilité.
 */
export class UpdateOrganizationRequest {
  @ApiPropertyOptional({
    description: 'Nouvelle dénomination légale (2–250 caractères).',
    minLength: 2,
    maxLength: 250,
    example: 'Acme SARL',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(250)
  legalName?: string;

  @ApiPropertyOptional({
    description:
      'Nom commercial. `null` pour effacer, absent pour conserver. ' +
      '1–250 caractères.',
    nullable: true,
    minLength: 1,
    maxLength: 250,
    example: 'Acme Distribution',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(250)
  tradeName?: string | null;

  @ApiPropertyOptional({
    description: "Secteur d'activité. `null` pour effacer.",
    nullable: true,
    maxLength: 120,
    example: 'Agroalimentaire',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  sector?: string | null;

  @ApiPropertyOptional({
    description: 'Région administrative. `null` pour effacer.',
    nullable: true,
    maxLength: 120,
    example: 'Centre',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  region?: string | null;

  @ApiPropertyOptional({
    description: 'Ville. `null` pour effacer.',
    nullable: true,
    maxLength: 120,
    example: 'Yaoundé',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string | null;

  @ApiPropertyOptional({
    description: 'Adresse postale. `null` pour effacer.',
    nullable: true,
    maxLength: 500,
    example: '12 rue de la Réunification',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @ApiPropertyOptional({
    description: "Mois de début de l'exercice fiscal (1–12).",
    minimum: 1,
    maximum: 12,
    example: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  fiscalYearStartMonth?: number;

  @ApiPropertyOptional({
    description:
      'Activer/désactiver le contrôle à quatre yeux sur les déclarations.',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  requireDeclarationReview?: boolean;

  @ApiPropertyOptional({
    description:
      "UUID de l'administration fiscale compétente. `null` pour effacer " +
      "(implique d'effacer aussi `taxCentreId`).",
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  taxAuthorityId?: string | null;

  @ApiPropertyOptional({
    description:
      'UUID du centre de rattachement. `null` pour effacer. ' +
      'Nécessite `taxAuthorityId` non null (CHECK DB).',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  taxCentreId?: string | null;
}

/**
 * Classe OpenAPI du thème JSONB. Miroir de `ThemeSchema`.
 */
export class ThemeRequest {
  @ApiPropertyOptional({
    description: 'Couleur primaire (hex 6 digits, ex. `#2563eb`).',
    pattern: '^#[0-9a-fA-F]{6}$',
    example: '#2563eb',
  })
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  primaryColor?: string;

  @ApiPropertyOptional({
    description: 'Couleur secondaire (hex 6 digits).',
    pattern: '^#[0-9a-fA-F]{6}$',
    example: '#1e40af',
  })
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  secondaryColor?: string;

  @ApiPropertyOptional({
    description: "Couleur d'accent (hex 6 digits).",
    pattern: '^#[0-9a-fA-F]{6}$',
    example: '#10b981',
  })
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  accentColor?: string;

  @ApiPropertyOptional({
    description: 'Famille de police.',
    enum: THEME_FONT_FAMILIES,
    example: 'inter',
  })
  @IsOptional()
  @IsIn(THEME_FONT_FAMILIES)
  fontFamily?: ThemeFontFamily;

  @ApiPropertyOptional({
    description: "Valeur d'arrondi des coins.",
    enum: THEME_BORDER_RADII,
    example: 'md',
  })
  @IsOptional()
  @IsIn(THEME_BORDER_RADII)
  borderRadius?: ThemeBorderRadius;
}

/**
 * Corps OpenAPI de `PATCH /v1/organizations/:organizationId/branding`.
 *
 * Miroir de `UpdateOrganizationBrandingSchema`. Toutes les URLs doivent
 * être HTTPS — vérifié par le CHECK DB + Zod.
 */
export class UpdateOrganizationBrandingRequest {
  @ApiPropertyOptional({
    description:
      'Slug URL-safe unique. `null` interdit si `isMarketplacePublic = true`. ' +
      "Conflit d'unicité → 409.",
    nullable: true,
    pattern: ORG_SLUG_REGEX.source,
    example: 'acme-cm',
  })
  @IsOptional()
  @IsString()
  @Matches(ORG_SLUG_REGEX)
  slug?: string | null;

  @ApiPropertyOptional({
    description: 'URL HTTPS du logo. `null` pour effacer.',
    format: 'uri',
    nullable: true,
    example: 'https://cdn.guc.cm/logos/acme.png',
  })
  @IsOptional()
  @IsUrl({ protocols: ['https'] })
  logoUrl?: string | null;

  @ApiPropertyOptional({
    description: "URL HTTPS de l'image de couverture. `null` pour effacer.",
    format: 'uri',
    nullable: true,
  })
  @IsOptional()
  @IsUrl({ protocols: ['https'] })
  coverUrl?: string | null;

  @ApiPropertyOptional({
    description: 'URL HTTPS du site officiel. `null` pour effacer.',
    format: 'uri',
    nullable: true,
    example: 'https://www.acme.cm',
  })
  @IsOptional()
  @IsUrl({ protocols: ['https'] })
  websiteUrl?: string | null;

  @ApiPropertyOptional({
    description:
      'Email de contact public. Normalisé en minuscules. `null` pour effacer.',
    format: 'email',
    nullable: true,
    example: 'contact@acme.cm',
  })
  @IsOptional()
  @IsEmail()
  contactEmail?: string | null;

  @ApiPropertyOptional({
    description: 'Téléphone de contact (E.164). `null` pour effacer.',
    nullable: true,
    pattern: ORG_PHONE_E164_REGEX.source,
    example: '+237655000000',
  })
  @IsOptional()
  @IsString()
  @Matches(ORG_PHONE_E164_REGEX)
  contactPhone?: string | null;

  @ApiPropertyOptional({
    description: 'Accroche marketing (max 200 chars). `null` pour effacer.',
    nullable: true,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  shortDescription?: string | null;

  @ApiPropertyOptional({
    description:
      'Description longue markdown (max 20 000 chars). `null` pour effacer.',
    nullable: true,
    maxLength: 20_000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  longDescription?: string | null;

  @ApiPropertyOptional({
    description:
      "Texte d'accroche de la page de connexion (max 300 chars). " +
      '`null` pour effacer.',
    nullable: true,
    maxLength: 300,
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  loginHeroText?: string | null;

  @ApiPropertyOptional({
    description:
      "URL HTTPS de l'image de fond de la page de connexion. `null` pour effacer.",
    format: 'uri',
    nullable: true,
  })
  @IsOptional()
  @IsUrl({ protocols: ['https'] })
  loginBackgroundUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Thème JSONB. `null` pour réinitialiser au thème par défaut.',
    type: ThemeRequest,
    nullable: true,
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ThemeRequest)
  theme?: ThemeRequest | null;
}

/**
 * Corps OpenAPI de `POST /v1/organizations/:organizationId/publish`.
 *
 * Miroir de `PublishOrganizationSchema`. Le trigger DB gère
 * `marketplacePublishedAt` — ne pas le passer ici.
 */
export class PublishOrganizationRequest {
  @ApiProperty({
    description:
      '`true` pour publier sur la marketplace, `false` pour dépublier. ' +
      'La transition est trackée par le trigger `organizations_marketplace_publish_guard`.',
    example: true,
  })
  @IsBoolean()
  publish!: boolean;

  @ApiPropertyOptional({
    description:
      "Marquer l'organisation comme « mise en avant » (ordre d'affichage prioritaire).",
    default: false,
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional({
    description: "Ordre d'affichage dans la marketplace (0 = premier).",
    minimum: 0,
    maximum: 32767,
    default: 0,
    example: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(32767)
  sortOrder?: number;
}

/**
 * Filtres OpenAPI de `GET /v1/organizations` (admin plateforme uniquement).
 *
 * Miroir de `ListOrganizationsQuerySchema`. La pagination keyset encode
 * `(createdAt, id)` en base64url — utiliser `nextCursor` pour la page
 * suivante.
 */
export class ListOrganizationsQueryDto {
  @ApiPropertyOptional({
    description: 'Nombre maximum de résultats par page (1–200).',
    minimum: 1,
    maximum: 200,
    default: 50,
    example: 50,
  })
  @IsOptional()
  limit?: number;

  @ApiPropertyOptional({
    description:
      "Curseur opaque de la page précédente (`nextCursor` d'une réponse " +
      'antérieure). Absent pour la première page.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Filtrer par nature juridique.',
    enum: ORGANIZATION_KINDS,
    example: 'legal_entity',
  })
  @IsOptional()
  @IsIn(ORGANIZATION_KINDS)
  kind?: OrganizationKind;

  @ApiPropertyOptional({
    description: 'Filtrer par statut de vérification du profil.',
    enum: VERIFICATION_STATUSES,
    example: 'verified',
  })
  @IsOptional()
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: VerificationStatus;

  @ApiPropertyOptional({
    description: 'Filtrer par code pays ISO 3166-1 alpha-2.',
    pattern: '^[A-Z]{2}$',
    example: 'CM',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  countryCode?: string;

  @ApiPropertyOptional({
    description:
      'Recherche plein-texte (ILIKE) sur `legalName`, `tradeName` et `sector`. ' +
      '1–100 caractères.',
    minLength: 1,
    maxLength: 100,
    example: 'acme',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({
    description:
      'Inclure les organisations fermées (`closed_at IS NOT NULL`). ' +
      'Défaut : `false` (organisations actives uniquement).',
    enum: ['true', 'false'],
    example: 'false',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  includeClosed?: string;
}

/**
 * Réponse paginée de `GET /v1/organizations`.
 *
 * `nextCursor` est `null` sur la dernière page. Le client peut itérer
 * en passant `nextCursor` à la requête suivante.
 */
export class ListOrganizationsResponseDto {
  @ApiProperty({
    description: 'Liste des organisations de la page courante.',
    type: [OrganizationResponse],
  })
  items!: OrganizationResponse[];

  @ApiPropertyOptional({
    description:
      'Curseur opaque pour la page suivante, ou `null` si dernière page.',
    nullable: true,
    format: 'uuid',
    example: '9c4e6679-7425-40de-944b-e07fc1f90ae7',
  })
  nextCursor!: string | null;
}
