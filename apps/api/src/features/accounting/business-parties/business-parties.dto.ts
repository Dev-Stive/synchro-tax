/**
 * Rôle : Schémas Zod (source de vérité runtime) + classes class-validator
 * (documentation OpenAPI uniquement) de la table `business_parties`
 * — clients et fournisseurs d'une organisation (H-05, D-006).
 *
 * ⚠️ **Table ORG-SCOPED** — chaque tiers appartient à UNE organisation.
 *    RLS `business_parties_org_isolation` (migration 0011). Un user ne
 *    voit que les tiers de ses orgs actives.
 *
 * ⚠️ **Table à double nature — STAFF vs PORTAIL** :
 *      - **Sans compte** (`user_id = NULL`) — tiers saisi manuellement
 *        par un admin (client/fournisseur historique importé, prospect
 *        non inscrit). Aucune authentification, aucune session.
 *      - **Avec compte** (`user_id = users.id`) — un compte utilisateur
 *        est lié à ce tiers (via `RegisterForOrgUseCase` ou
 *        `AcceptInvitationUseCase`). Le compte n'a AUCUN droit sur
 *        l'organisation — il voit uniquement ses propres factures et
 *        paiements via la RLS portail (`business_parties_user_idx`).
 *    Un même compte peut être staff ET client de la même org (deux
 *    tables distinctes) — pas d'anti-doublon cross-kind.
 *
 * ⚠️ **`user_id` IMMUABLE après création** — le lien compte ↔ tiers
 *    est posé une seule fois (signup ou acceptation d'invitation).
 *    Changer `user_id` casserait la RLS portail (`business_parties_user_idx`
 *    suppose que le lien est stable) et rendrait les factures
 *    existantes invisibles au bon compte. Le DTO d'`Update` n'expose
 *    PAS ce champ.
 *
 * ⚠️ **Soft-delete (`archived_at`)** — PAS de hard DELETE en usage
 *    courant. Un tiers archivé reste en base (traçabilité des
 *    factures/écritures référencées) mais est exclu de `list` par
 *    défaut (`includeArchived: false`). La méthode `archive()` du
 *    repo positionne `archived_at = now()` — opération **terminale**
 *    (aucun `unarchive` en V1). Le DELETE hard reste possible pour un
 *    admin (via le repo, FK bloquante si référencé).
 *
 * ⚠️ **Pair `tax_identifier` / `tax_identifier_scheme`** — contrainte
 *    `business_parties_identifier_pair`
 *    (`(tax_identifier IS NULL) = (tax_identifier_scheme IS NULL)`).
 *    Un identifiant fiscal DOIT avoir son schéma, et vice-versa.
 *    Enforced par le `.superRefine()` de `CreateBusinessPartySchema`.
 *    Sur `Update`, la validation est déléguée à la DB → 23514 → 422.
 *
 * ⚠️ **`tax_identifier` UPPERCASE obligatoire** — contrainte
 *    `business_parties_niu_check` (nom historique, applique sur
 *    `tax_identifier`) : `tax_identifier = upper(tax_identifier) AND
 *    tax_identifier ~ '^[A-Z0-9]{5,30}$'`. Le Zod `.toUpperCase()`
 *    normalise côté API — le client peut envoyer n'importe quelle
 *    casse, le repo reçoit l'uppercase.
 *
 * ⚠️ **`is_customer` / `is_supplier` — au moins un des deux** —
 *    contrainte `business_parties_has_role`. Enforced par
 *    `.superRefine()` sur `Create` (défauts `false` + au moins un
 *    requis). Sur `Update`, le service valide (le DTO ne connaît
 *    pas l'état actuel).
 *
 * ⚠️ **`signup_source` — attribution analytics** :
 *      - `landing`     — inscription depuis le landing de l'org
 *      - `marketplace` — inscription depuis la marketplace publique
 *      - `invitation`  — acceptation d'invitation (client ou fournisseur)
 *      - `manual`      — créé par un admin (via `create` — ce DTO)
 *      - `import`      — import CSV (via `import_batches`)
 *    Le DTO `CreateBusinessPartySchema` NE l'expose PAS — le
 *    `create()` du repo le force à `'manual'` (l'API admin est
 *    toujours une création manuelle). Les autres sources viennent
 *    des use-cases (`createForUser` avec `signupSource` explicite).
 *
 * ⚠️ **`invited_by` / `signup_at` — traçabilité** :
 *      - `invited_by` — UUID du staff qui a émis l'invitation
 *        (`NULL` pour `landing`, `marketplace`, `manual`, `import`)
 *      - `signup_at` — date de liaison compte ↔ tiers (`NULL` tant
 *        que `user_id IS NULL`). Maintenu par les use-cases
 *        d'inscription / acceptation.
 *    Enforced par les use-cases, pas par ce DTO. Les CHECK DB sur
 *    ces colonnes sont permissifs (pas de contrainte stricte
 *    `signup_at` ⇔ `user_id` — c'est une convention applicative).
 *
 * ⚠️ **`row_version` — verrou optimiste V2** — la table porte
 *    `row_version` et le trigger `bump_row_version` l'incrémente à
 *    chaque UPDATE. `UpdateBusinessPartySchema` expose `rowVersion`
 *    en **optionnel** :
 *      - fourni → UPDATE ... WHERE id = $1 AND row_version = $N.
 *        Si 0 rows → soit 404 (introuvable), soit 409 (version
 *        périmée, un autre admin a modifié la ligne entre-temps).
 *      - absent → UPDATE ... WHERE id = $1 (last-write-wins, V1
 *        par défaut). Le `row_version` est quand même bumpé par le
 *        trigger — le client peut le lire dans la réponse pour
 *        détecter un changement ultérieur.
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité)
 *   - `@nestjs/swagger` (ApiProperty / ApiPropertyOptional — OpenAPI)
 *   - `class-validator` (validation déclarative OpenAPI uniquement)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Migrations d'origine :
 *   - `0004_accounting` (table initiale, colonne `niu` + soft-delete `archived_at`)
 *   - `0011_row_level_security` (RLS)
 *   - `0024_organization_marketplace` (renommage `niu` → `tax_identifier`,
 *     ajout `tax_identifier_scheme`, `country_code`, `user_id`,
 *     `signup_source`, `invited_by`, `signup_at`, `row_version`)
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { z } from 'zod';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Enum applicatif `signup_source` — origine du rattachement compte ↔
 * tiers (traçabilité analytics). Aligné sur
 * `business_parties_signup_source_check` (CHECK DB accepte NULL + ces
 * 5 valeurs).
 */
export const SIGNUP_SOURCES = [
  'landing',
  'marketplace',
  'invitation',
  'manual',
  'import',
] as const;
export type SignupSource = (typeof SIGNUP_SOURCES)[number];

/**
 * Bornes du `name` — alignées sur `business_parties_name_check`
 * (`char_length(btrim(name)) BETWEEN 1 AND 250`).
 */
export const BUSINESS_PARTY_NAME_MIN = 1;
export const BUSINESS_PARTY_NAME_MAX = 250;

/**
 * Bornes libres pour `city` / `address` / `notes` — pas de contrainte
 * DB (juste `text`), plafonds applicatifs pour éviter les payloads
 * volumineux.
 */
export const BUSINESS_PARTY_CITY_MAX = 120;
export const BUSINESS_PARTY_ADDRESS_MAX = 500;
export const BUSINESS_PARTY_NOTES_MAX = 2000;

/**
 * Regex du `tax_identifier` — alignée sur `business_parties_niu_check`
 * (constraint DB conservée après renommage `niu` → `tax_identifier`) :
 * `^[A-Z0-9]{5,30}$`. Le Zod applique `.toUpperCase()` avant la
 * validation pour accepter n'importe quelle casse côté client.
 */
export const TAX_IDENTIFIER_REGEX = /^[A-Z0-9]{5,30}$/;

/**
 * Regex du `phone` — alignée sur `business_parties_phone_check`
 * (`^\+[1-9][0-9]{7,14}$`). Format E.164 strict.
 */
export const PHONE_E164_REGEX = /^\+[1-9][0-9]{7,14}$/;

/**
 * Regex d'une URL HTTPS — alignée sur `business_parties_logo_url_check`
 * (`logo_url ~ '^https://'`).
 */
export const HTTPS_URL_REGEX = /^https:\/\//;

/**
 * Regex d'un code pays ISO 3166-1 alpha-2 — alignée sur les CHECKs de
 * `countries.code`.
 */
export const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;

/**
 * Bornes `country_code` / `tax_identifier_scheme` — vérifiées
 * uniquement via la FK DB ; le Zod fait un `max` pour éviter les
 * payloads volumineux.
 */
export const COUNTRY_CODE_LENGTH = 2;
export const SCHEME_CODE_MAX = 60;

/**
 * Pagination keyset `(created_at DESC, id DESC)`. `limit` borné
 * (plafond global du projet 200).
 */
const PAGINATION_SCHEMA = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
};

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — SOURCE DE VÉRITÉ RUNTIME
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Filtres + pagination de `GET /v1/accounting/business-parties`.
 *
 * Filtres :
 *   - `isCustomer`     — true/false (booléen exact)
 *   - `isSupplier`     — true/false
 *   - `includeArchived` — inclure les tiers archivés (défaut `false`)
 *   - `hasUser`        — filtrer par présence d'un compte lié
 *   - `q`              — recherche ILIKE sur `name` (trgm index)
 *   - `countryCode`    — filtrer par pays (ISO 3166-1 alpha-2)
 *   - `cursor` / `limit` — pagination keyset (tri `created_at DESC, id DESC`)
 */
export const ListBusinessPartiesQuerySchema = z
  .object({
    limit: PAGINATION_SCHEMA.limit,
    cursor: PAGINATION_SCHEMA.cursor,
    isCustomer: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .optional(),
    isSupplier: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .optional(),
    includeArchived: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .optional(),
    hasUser: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .optional(),
    q: z.string().trim().min(1).max(100).optional(),
    countryCode: z.string().regex(COUNTRY_CODE_REGEX).optional(),
  })
  .strict();

export type ListBusinessPartiesQuery = z.infer<
  typeof ListBusinessPartiesQuerySchema
>;

/**
 * Corps de `POST /v1/accounting/business-parties`.
 *
 * ⚠️ **`organizationId` ABSENT** — déduit de `ctx.organizationId`
 *    (`OrganizationGuard`).
 *
 * ⚠️ **`userId`, `signupSource`, `invitedBy`, `signupAt` ABSENTS** —
 *    le repo `create()` force `signupSource = 'manual'`, `userId = null`,
 *    `invitedBy = null`, `signupAt = null` (création admin d'un tiers
 *    sans compte). Le lien compte ↔ tiers se fait UNIQUEMENT via
 *    `createForUser` (interne aux use-cases d'inscription/invitation).
 *
 * ⚠️ **`isCustomer` ET `isSupplier` — au moins un des deux** —
 *    contrainte `business_parties_has_role`. Enforced par le
 *    `.superRefine()` ci-dessous.
 *
 * ⚠️ **Pair `taxIdentifier` / `taxIdentifierScheme`** — enforced par
 *    le `.superRefine()` (les deux présents ou les deux absents).
 */
export const CreateBusinessPartySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(BUSINESS_PARTY_NAME_MIN)
      .max(BUSINESS_PARTY_NAME_MAX),
    isCustomer: z.boolean().default(false),
    isSupplier: z.boolean().default(false),
    phone: z
      .string()
      .trim()
      .regex(PHONE_E164_REGEX, 'Format E.164 attendu (ex. +237612345678)')
      .nullable()
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.string().email())
      .nullable()
      .optional(),
    city: z.string().trim().max(BUSINESS_PARTY_CITY_MAX).nullable().optional(),
    address: z
      .string()
      .trim()
      .max(BUSINESS_PARTY_ADDRESS_MAX)
      .nullable()
      .optional(),
    logoUrl: z
      .string()
      .trim()
      .regex(HTTPS_URL_REGEX, 'URL HTTPS attendue')
      .nullable()
      .optional(),
    taxIdentifier: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        TAX_IDENTIFIER_REGEX,
        'Identifiant fiscal attendu (alphanumérique majuscule, 5–30 car.)',
      )
      .nullable()
      .optional(),
    taxIdentifierScheme: z
      .string()
      .trim()
      .max(SCHEME_CODE_MAX)
      .nullable()
      .optional(),
    countryCode: z.string().regex(COUNTRY_CODE_REGEX).nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(BUSINESS_PARTY_NOTES_MAX)
      .nullable()
      .optional(),
  })
  .strict()
  .superRefine((dto, ctx) => {
    if (!dto.isCustomer && !dto.isSupplier) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Un tiers doit être au moins `isCustomer` ou `isSupplier` ' +
          '(contrainte `business_parties_has_role`)',
        path: ['isCustomer'],
      });
    }
    const hasTaxId = dto.taxIdentifier != null;
    const hasScheme = dto.taxIdentifierScheme != null;
    if (hasTaxId !== hasScheme) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          '`taxIdentifier` et `taxIdentifierScheme` doivent être ' +
          'renseignés ensemble (contrainte `business_parties_identifier_pair`)',
        path: hasTaxId ? ['taxIdentifierScheme'] : ['taxIdentifier'],
      });
    }
  });

export type CreateBusinessPartyDto = z.infer<typeof CreateBusinessPartySchema>;

/**
 * Corps de `PATCH /v1/accounting/business-parties/:id`.
 *
 * ⚠️ **`userId`, `organizationId`, `signupSource`, `invitedBy`,
 *    `signupAt`, `createdAt` EXCLUS** — immuables après création.
 *
 * ⚠️ **`isCustomer` / `isSupplier`** — permet de les modifier, mais la
 *    combinaison finale doit rester ≥ 1 vrai. Le DTO ne valide PAS ce
 *    point (il ne connaît pas l'état actuel — c'est le rôle du service
 *    ou de la DB via `business_parties_has_role` → 23514 → 422).
 *
 * ⚠️ **`taxIdentifier` / `taxIdentifierScheme`** — idem : la
 *    combinaison finale doit rester pair. Le DB CHECK
 *    (`business_parties_identifier_pair`) rejette sinon.
 *
 * ⚠️ **`rowVersion` optionnel** — s'il est fourni, le repo applique un
 *    verrou optimiste `WHERE row_version = $N`. Si 0 rows retournées,
 *    le service distingue 404 (introuvable) de 409 (version périmée)
 *    via un `findById`. S'il est absent, last-write-wins (V1).
 *
 * ⚠️ **Body vide accepté** — le repo retourne l'état courant sans
 *    UPDATE inutile (PATCH idempotent).
 */
export const UpdateBusinessPartySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(BUSINESS_PARTY_NAME_MIN)
      .max(BUSINESS_PARTY_NAME_MAX)
      .optional(),
    isCustomer: z.boolean().optional(),
    isSupplier: z.boolean().optional(),
    phone: z.string().trim().regex(PHONE_E164_REGEX).nullable().optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.string().email())
      .nullable()
      .optional(),
    city: z.string().trim().max(BUSINESS_PARTY_CITY_MAX).nullable().optional(),
    address: z
      .string()
      .trim()
      .max(BUSINESS_PARTY_ADDRESS_MAX)
      .nullable()
      .optional(),
    logoUrl: z.string().trim().regex(HTTPS_URL_REGEX).nullable().optional(),
    taxIdentifier: z
      .string()
      .trim()
      .toUpperCase()
      .regex(TAX_IDENTIFIER_REGEX)
      .nullable()
      .optional(),
    taxIdentifierScheme: z
      .string()
      .trim()
      .max(SCHEME_CODE_MAX)
      .nullable()
      .optional(),
    countryCode: z.string().regex(COUNTRY_CODE_REGEX).nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(BUSINESS_PARTY_NOTES_MAX)
      .nullable()
      .optional(),
    rowVersion: z.coerce.number().int().min(1).optional(),
  })
  .strict();

export type UpdateBusinessPartyDto = z.infer<typeof UpdateBusinessPartySchema>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse publique d'un tiers — **complète** (tous champs métier, y
 * compris nullables pour la traçabilité).
 */
export class BusinessPartyResponse {
  @ApiProperty({
    description: 'UUID du tiers.',
    format: 'uuid',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  id!: string;

  @ApiProperty({
    description:
      'UUID de l’organisation propriétaire. Déduit de ' +
      '`ctx.organizationId` à la création, immuable.',
    format: 'uuid',
  })
  organizationId!: string;

  @ApiProperty({
    description:
      'Nom affiché du tiers (raison sociale, nom commercial ou nom du contact).',
    minLength: BUSINESS_PARTY_NAME_MIN,
    maxLength: BUSINESS_PARTY_NAME_MAX,
    example: 'Atelier Nguemo Couture',
  })
  name!: string;

  @ApiProperty({
    description:
      'Vrai si le tiers peut être facturé (client). Un tiers peut être ' +
      'à la fois client et fournisseur.',
    example: true,
  })
  isCustomer!: boolean;

  @ApiProperty({
    description: 'Vrai si le tiers est un fournisseur.',
    example: false,
  })
  isSupplier!: boolean;

  @ApiPropertyOptional({
    description: 'Téléphone au format E.164.',
    nullable: true,
    example: '+237612345678',
  })
  phone!: string | null;

  @ApiPropertyOptional({
    description: 'Email (forcé en minuscules).',
    format: 'email',
    nullable: true,
    example: 'contact@atelier-nguemo.cm',
  })
  email!: string | null;

  @ApiPropertyOptional({
    description: 'Ville.',
    nullable: true,
    example: 'Douala',
  })
  city!: string | null;

  @ApiPropertyOptional({
    description: 'Adresse postale complète.',
    nullable: true,
    example: '12 rue de la Réunification, Bonapriso',
  })
  address!: string | null;

  @ApiPropertyOptional({
    description: 'URL HTTPS du logo du tiers.',
    nullable: true,
  })
  logoUrl!: string | null;

  @ApiPropertyOptional({
    description:
      'Identifiant fiscal (NIU ou équivalent). UPPERCASE. Toujours ' +
      'accompagné de `taxIdentifierScheme`.',
    nullable: true,
    pattern: '^[A-Z0-9]{5,30}$',
    example: 'P012345678912M',
  })
  taxIdentifier!: string | null;

  @ApiPropertyOptional({
    description:
      'Schéma d’identifiant fiscal (FK `identifier_schemes.code`). ' +
      'Toujours accompagné de `taxIdentifier`.',
    nullable: true,
    example: 'cm_niu',
  })
  taxIdentifierScheme!: string | null;

  @ApiPropertyOptional({
    description: 'Code pays ISO 3166-1 alpha-2.',
    nullable: true,
    example: 'CM',
  })
  countryCode!: string | null;

  @ApiPropertyOptional({
    description: 'Notes libres sur le tiers.',
    nullable: true,
  })
  notes!: string | null;

  @ApiPropertyOptional({
    description:
      'UUID du compte applicatif lié à ce tiers (portail client / ' +
      'fournisseur). `null` pour un tiers saisi manuellement par un ' +
      'admin (aucun compte associé). **Immuable** une fois posé.',
    format: 'uuid',
    nullable: true,
  })
  userId!: string | null;

  @ApiPropertyOptional({
    description:
      'Origine du rattachement du compte à ce tiers. `null` si ' +
      '`userId = null`. Valeurs : `landing`, `marketplace`, `invitation`, ' +
      '`manual`, `import`.',
    enum: SIGNUP_SOURCES,
    nullable: true,
    example: 'invitation',
  })
  signupSource!: SignupSource | null;

  @ApiPropertyOptional({
    description:
      'UUID du staff qui a émis l’invitation, si `signupSource = ' +
      'invitation`. `null` sinon.',
    format: 'uuid',
    nullable: true,
  })
  invitedBy!: string | null;

  @ApiPropertyOptional({
    description:
      'Date de liaison du compte à ce tiers (datetime ISO). `null` si ' +
      '`userId = null`.',
    format: 'date-time',
    nullable: true,
  })
  signupAt!: string | null;

  @ApiProperty({
    description: 'Date et heure de création (UTC).',
    format: 'date-time',
  })
  createdAt!: string;

  @ApiProperty({
    description: 'Date et heure de la dernière modification (UTC).',
    format: 'date-time',
  })
  updatedAt!: string;

  @ApiPropertyOptional({
    description:
      'Date d’archivage (soft-delete). `null` tant que le tiers est ' +
      'actif. Un tiers archivé reste lisible (factures historiques) ' +
      'mais est exclu de `list` par défaut.',
    format: 'date-time',
    nullable: true,
  })
  archivedAt!: string | null;

  @ApiProperty({
    description:
      'Version de la ligne, incrémentée à chaque modification ' +
      '(verrou optimiste — voir `bump_row_version`).',
    minimum: 1,
    example: 1,
  })
  rowVersion!: number;
}

/**
 * Réponse paginée de `GET /v1/accounting/business-parties`.
 */
export class ListBusinessPartiesResponseDto {
  @ApiProperty({
    description: 'Liste des tiers de la page courante.',
    type: [BusinessPartyResponse],
  })
  items!: BusinessPartyResponse[];

  @ApiPropertyOptional({
    description:
      'Curseur opaque base64url pour la page suivante. `null` si ' +
      'dernière page. Encodage interne : `{c: ISO, i: uuid}` (clé ' +
      'composite `createdAt` + `id`).',
    nullable: true,
    example: 'eyJjIjoiMjAyNi0wMS0xNVQwODowMDowMFoiLCJpIjoiLi4uIn0',
  })
  nextCursor!: string | null;
}

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — CORPS DE REQUÊTE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps OpenAPI de `POST /v1/accounting/business-parties`.
 */
export class CreateBusinessPartyRequest {
  @ApiProperty({
    description: 'Nom affiché du tiers.',
    minLength: BUSINESS_PARTY_NAME_MIN,
    maxLength: BUSINESS_PARTY_NAME_MAX,
    example: 'Atelier Nguemo Couture',
  })
  @IsString()
  @MinLength(BUSINESS_PARTY_NAME_MIN)
  @MaxLength(BUSINESS_PARTY_NAME_MAX)
  name!: string;

  @ApiPropertyOptional({
    description:
      'Client facturable. Au moins un de `isCustomer` / `isSupplier` ' +
      'doit être vrai (défaut `false`).',
    default: false,
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isCustomer?: boolean;

  @ApiPropertyOptional({
    description:
      'Fournisseur. Au moins un de `isCustomer` / `isSupplier` doit ' +
      'être vrai.',
    default: false,
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isSupplier?: boolean;

  @ApiPropertyOptional({
    description: 'Téléphone au format E.164.',
    pattern: '^\\+[1-9][0-9]{7,14}$',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(PHONE_E164_REGEX)
  phone?: string | null;

  @ApiPropertyOptional({
    description: 'Email (forcé en minuscules).',
    format: 'email',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  email?: string | null;

  @ApiPropertyOptional({
    description: 'Ville.',
    maxLength: BUSINESS_PARTY_CITY_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(BUSINESS_PARTY_CITY_MAX)
  city?: string | null;

  @ApiPropertyOptional({
    description: 'Adresse postale complète.',
    maxLength: BUSINESS_PARTY_ADDRESS_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(BUSINESS_PARTY_ADDRESS_MAX)
  address?: string | null;

  @ApiPropertyOptional({
    description: 'URL HTTPS du logo.',
    pattern: '^https://',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(HTTPS_URL_REGEX)
  logoUrl?: string | null;

  @ApiPropertyOptional({
    description:
      'Identifiant fiscal (NIU, RCCM…). UPPERCASE forcé. Doit être ' +
      'accompagné de `taxIdentifierScheme`.',
    pattern: '^[A-Z0-9]{5,30}$',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(TAX_IDENTIFIER_REGEX)
  taxIdentifier?: string | null;

  @ApiPropertyOptional({
    description:
      'Schéma d’identifiant fiscal (FK `identifier_schemes.code`). ' +
      'Requis si `taxIdentifier` est fourni.',
    maxLength: SCHEME_CODE_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(SCHEME_CODE_MAX)
  taxIdentifierScheme?: string | null;

  @ApiPropertyOptional({
    description: 'Code pays ISO 3166-1 alpha-2.',
    pattern: '^[A-Z]{2}$',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(COUNTRY_CODE_REGEX)
  countryCode?: string | null;

  @ApiPropertyOptional({
    description: 'Notes libres.',
    maxLength: BUSINESS_PARTY_NOTES_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(BUSINESS_PARTY_NOTES_MAX)
  notes?: string | null;
}

/**
 * Corps OpenAPI de `PATCH /v1/accounting/business-parties/:id`.
 */
export class UpdateBusinessPartyRequest {
  @ApiPropertyOptional({
    description: 'Nouveau nom.',
    minLength: BUSINESS_PARTY_NAME_MIN,
    maxLength: BUSINESS_PARTY_NAME_MAX,
  })
  @IsOptional()
  @IsString()
  @MinLength(BUSINESS_PARTY_NAME_MIN)
  @MaxLength(BUSINESS_PARTY_NAME_MAX)
  name?: string;

  @ApiPropertyOptional({ description: 'Client facturable.' })
  @IsOptional()
  @IsBoolean()
  isCustomer?: boolean;

  @ApiPropertyOptional({ description: 'Fournisseur.' })
  @IsOptional()
  @IsBoolean()
  isSupplier?: boolean;

  @ApiPropertyOptional({
    description: 'Nouveau téléphone E.164. `null` pour retirer.',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(PHONE_E164_REGEX)
  phone?: string | null;

  @ApiPropertyOptional({
    description: 'Nouvel email. `null` pour retirer.',
    format: 'email',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  email?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BUSINESS_PARTY_CITY_MAX)
  city?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BUSINESS_PARTY_ADDRESS_MAX)
  address?: string | null;

  @ApiPropertyOptional({
    description: 'Nouvelle URL logo. `null` pour retirer.',
    pattern: '^https://',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(HTTPS_URL_REGEX)
  logoUrl?: string | null;

  @ApiPropertyOptional({
    description:
      'Nouvel identifiant fiscal. `null` pour retirer (le schéma doit ' +
      'aussi être null).',
    pattern: '^[A-Z0-9]{5,30}$',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(TAX_IDENTIFIER_REGEX)
  taxIdentifier?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCHEME_CODE_MAX)
  taxIdentifierScheme?: string | null;

  @ApiPropertyOptional({
    description: 'Nouveau code pays ISO.',
    pattern: '^[A-Z]{2}$',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(COUNTRY_CODE_REGEX)
  countryCode?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(BUSINESS_PARTY_NOTES_MAX)
  notes?: string | null;

  @ApiPropertyOptional({
    description:
      'Version attendue de la ligne (verrou optimiste). Si fourni et ' +
      'que la version ne correspond plus → 409 Conflict. Si omis, ' +
      'last-write-wins.',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  rowVersion?: number;
}

/**
 * Filtres OpenAPI de `GET /v1/accounting/business-parties`.
 */
export class ListBusinessPartiesQueryDto {
  @ApiPropertyOptional({
    description: 'Nombre maximum de résultats par page (1–200).',
    minimum: 1,
    maximum: 200,
    default: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Curseur opaque base64url de la page précédente. Absent pour la ' +
      'première page.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Filtrer par rôle client.',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  isCustomer?: string;

  @ApiPropertyOptional({
    description: 'Filtrer par rôle fournisseur.',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  isSupplier?: string;

  @ApiPropertyOptional({
    description:
      'Inclure les tiers archivés. Défaut `false` (seuls les tiers ' +
      'actifs sont listés).',
    enum: ['true', 'false'],
    default: 'false',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  includeArchived?: string;

  @ApiPropertyOptional({
    description:
      'Filtrer par présence d’un compte lié. `true` = uniquement les ' +
      'tiers avec `userId`, `false` = uniquement les tiers sans compte.',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  hasUser?: string;

  @ApiPropertyOptional({
    description:
      'Recherche ILIKE sur `name` (index trigram activé). 1–100 car.',
    minLength: 1,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({
    description: 'Code pays ISO 3166-1 alpha-2.',
    pattern: '^[A-Z]{2}$',
  })
  @IsOptional()
  @IsString()
  @Matches(COUNTRY_CODE_REGEX)
  countryCode?: string;
}
