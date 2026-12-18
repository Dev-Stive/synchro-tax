/**
 * Contrats d’entrée et de sortie de l’administration plateforme des
 * fournisseurs d’intégration.
 *
 * Les schémas Zod valident réellement les requêtes. Les classes Swagger
 * décrivent explicitement les mêmes champs pour OpenAPI; elles ne remplacent
 * donc pas la validation d’exécution. Les propriétés correspondent au
 * catalogue `integration_providers` enrichi par la migration 0023.
 *
 * Aucun secret ni aucune référence Vault n’appartient à cette ressource.
 * Les champs de preuve décrivent uniquement la disponibilité de l’API du
 * fournisseur.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

/** Expression correspondant au format de la colonne `integration_providers.code`. */
export const PROVIDER_CODE_PATTERN = /^[a-z0-9_]+$/;

/** Format ISO 3166-1 alpha-2 des codes pays conservés dans le catalogue. */
export const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;

/** Format HTTPS imposé aux liens externes du catalogue fournisseur. */
export const HTTPS_URL_PATTERN = '^https://';

/** Valeurs autorisées par l’enum PostgreSQL `integration_kind`. */
export const INTEGRATION_KINDS = [
  'tax_administration',
  'taxpayer_identity',
  'payment',
  'sms',
  'email',
  'push',
  'accounting_import',
  'ussd',
  'reference',
] as const;

/** Valeurs autorisées par l’enum PostgreSQL `api_availability`. */
export const API_AVAILABILITIES = [
  'public_documented',
  'access_on_request',
  'vendor_advertised',
  'reported_unconfirmed',
  'portal_only',
  'unknown',
] as const;

/** Type métier déduit des valeurs réellement persistables dans PostgreSQL. */
export type IntegrationKind = (typeof INTEGRATION_KINDS)[number];

/** Type métier de l’état de disponibilité de l’API du fournisseur. */
export type ApiAvailability = (typeof API_AVAILABILITIES)[number];

/** Valide une URL absolue en HTTPS, conformément aux CHECK de la base. */
const httpsUrlSchema = z.url().refine(
  (value) => {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  },
  { message: 'URL must use HTTPS and must not contain credentials' },
);

/** Décrit les champs mutables partagés par les DTO de création et de mise à jour. */
const providerFieldSchemas = {
  /** Code stable utilisé par les intégrations et les clés étrangères métier. */
  code: z.string().trim().min(1).max(100).regex(PROVIDER_CODE_PATTERN),
  /** Nom lisible présenté dans les écrans d’administration et le catalogue. */
  name: z.string().trim().min(1).max(255),
  /** Domaine fonctionnel du fournisseur. */
  kind: z.enum(INTEGRATION_KINDS),
  /** Codes des pays dans lesquels le fournisseur est pertinent. */
  countryCodes: z
    .array(z.string().regex(COUNTRY_CODE_PATTERN))
    .max(300)
    .superRefine((codes, context) => {
      if (new Set(codes).size !== codes.length) {
        context.addIssue({
          code: 'custom',
          message: 'Country codes must be unique',
        });
      }
    }),
  /** Niveau de preuve connu concernant l’API du fournisseur. */
  apiAvailability: z.enum(API_AVAILABILITIES),
  /** Documentation technique officielle, lorsqu’elle existe. */
  docsUrl: httpsUrlSchema.nullable().optional(),
  /** Portail fournisseur ou portail métier associé. */
  portalUrl: httpsUrlSchema.nullable().optional(),
  /** Justification éditoriale de l’état de disponibilité API. */
  evidenceNote: z.string().trim().min(1).max(10_000),
  /** Sources HTTPS consultées pour justifier l’état API. */
  evidenceUrls: z.array(httpsUrlSchema).max(100),
  /** Date ISO de la dernière vérification des sources. */
  verifiedOn: z.iso.date(),
  /** Résumé court affichable dans les vues de catalogue. */
  shortSummary: z.string().trim().max(140).nullable().optional(),
  /** Description longue du fournisseur; peut contenir du Markdown éditorial. */
  description: z.string().max(20_000).nullable().optional(),
  /** Image du logo, hébergée sur une URL HTTPS. */
  logoUrl: httpsUrlSchema.nullable().optional(),
  /** Image de couverture facultative, hébergée sur une URL HTTPS. */
  coverUrl: httpsUrlSchema.nullable().optional(),
  /** Adresse de contact publique du fournisseur. */
  contactEmail: z.email().nullable().optional(),
  /** Page HTTPS de contact ou d’assistance. */
  contactUrl: httpsUrlSchema.nullable().optional(),
  /** Contrôle la visibilité dans le catalogue public. */
  isPublic: z.boolean(),
  /** Contrôle la mise en avant dans les vues de catalogue. */
  isFeatured: z.boolean(),
  /** Ordre d’affichage; les petites valeurs apparaissent en premier. */
  sortOrder: z.number().int().min(-32_768).max(32_767),
};

/**
 * Valide la création d’un fournisseur.
 *
 * Les champs facultatifs ont des valeurs par défaut alignées sur la base.
 * Une disponibilité API autre que `unknown` exige au moins une URL de preuve,
 * comme l’impose aussi la contrainte `integration_providers_evidence`.
 */
export const CreateProviderSchema = z
  .object({
    ...providerFieldSchemas,
    countryCodes: providerFieldSchemas.countryCodes.default([]),
    apiAvailability: providerFieldSchemas.apiAvailability.default('unknown'),
    evidenceUrls: providerFieldSchemas.evidenceUrls.default([]),
    isPublic: providerFieldSchemas.isPublic.default(false),
    isFeatured: providerFieldSchemas.isFeatured.default(false),
    sortOrder: providerFieldSchemas.sortOrder.default(0),
  })
  .strict()
  .refine(
    (provider) =>
      provider.apiAvailability === 'unknown' ||
      provider.evidenceUrls.length > 0,
    {
      path: ['evidenceUrls'],
      message: 'Evidence URLs are required unless API availability is unknown',
    },
  );

/**
 * Valide un patch non vide. Les contraintes entre la disponibilité et les
 * preuves sont évaluées par le service sur l’état fusionné avec la ligne
 * existante, puis garanties par la contrainte PostgreSQL.
 */
export const UpdateProviderSchema = z
  .object(providerFieldSchemas)
  .partial()
  .strict()
  .refine((provider) => Object.keys(provider).length > 0, {
    message: 'At least one provider field must be supplied',
  });

/**
 * Valide les paramètres du catalogue avec pagination keyset et filtres
 * optionnels. Les booléens sont des chaînes parce que les query params HTTP
 * arrivent sous forme textuelle.
 */
export const ListProvidersQuerySchema = z
  .object({
    /** Taille de page entière, bornée pour maîtriser le coût de la requête. */
    limit: z.coerce.number().int().min(1).max(200).default(50),
    /** Curseur opaque retourné par la page précédente. */
    cursor: z.string().min(1).max(2_000).optional(),
    /** Recherche partielle insensible à la casse sur le code et le nom. */
    q: z.string().trim().min(1).max(100).optional(),
    /** Filtre exact par domaine fonctionnel. */
    kind: z.enum(INTEGRATION_KINDS).optional(),
    /** Filtre exact par état de disponibilité de l’API. */
    apiAvailability: z.enum(API_AVAILABILITIES).optional(),
    /** Filtre de visibilité publique, transmis comme `true` ou `false`. */
    isPublic: z.enum(['true', 'false']).optional(),
    /** Filtre de mise en avant, transmis comme `true` ou `false`. */
    isFeatured: z.enum(['true', 'false']).optional(),
  })
  .strict();

/** Données de création validées par {@link CreateProviderSchema}. */
export type CreateProviderDto = z.infer<typeof CreateProviderSchema>;

/** Patch fournisseur validé par {@link UpdateProviderSchema}. */
export type UpdateProviderDto = z.infer<typeof UpdateProviderSchema>;

/** Filtres de liste validés par {@link ListProvidersQuerySchema}. */
export type ListProvidersQuery = z.infer<typeof ListProvidersQuerySchema>;

/**
 * Représentation OpenAPI du corps de création.
 *
 * Les décorateurs décrivent explicitement le caractère requis, le type,
 * les limites, le format, les valeurs d’énumération et les exemples. La
 * validation d’exécution demeure celle de `CreateProviderSchema`.
 */
export class CreateProviderRequest {
  /** Identifiant stable, en minuscules, partagé avec les consommateurs API. */
  @ApiProperty({
    type: String,
    description:
      'Code stable du fournisseur, composé de minuscules, chiffres et underscores.',
    minLength: 1,
    maxLength: 100,
    pattern: PROVIDER_CODE_PATTERN.source,
    example: 'tax_portal_cm',
  })
  code!: string;

  /** Nom complet utilisé dans l’administration et le catalogue. */
  @ApiProperty({
    type: String,
    description: 'Nom lisible du fournisseur d’intégration.',
    minLength: 1,
    maxLength: 255,
    example: 'Portail fiscal du Cameroun',
  })
  name!: string;

  /** Famille fonctionnelle du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Famille fonctionnelle à laquelle appartient le fournisseur.',
    enum: INTEGRATION_KINDS,
    example: 'tax_administration',
  })
  kind!: IntegrationKind;

  /** Pays couverts; omission équivaut à une liste vide. */
  @ApiPropertyOptional({
    type: [String],
    description: 'Codes pays ISO 3166-1 alpha-2 pris en charge.',
    items: { type: 'string', pattern: COUNTRY_CODE_PATTERN.source },
    maxItems: 300,
    uniqueItems: true,
    default: [],
    example: ['CM'],
  })
  countryCodes?: string[];

  /** Évaluation documentée de l’existence et de l’accessibilité de l’API. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Niveau de disponibilité de l’API confirmé par les éléments de preuve.',
    enum: API_AVAILABILITIES,
    default: 'unknown',
    example: 'public_documented',
  })
  apiAvailability?: ApiAvailability;

  /** Lien officiel vers la documentation de l’API; accepte `null` pour l’effacer. */
  @ApiPropertyOptional({
    type: String,
    description: 'URL HTTPS de la documentation technique officielle.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
    example: 'https://example.test/docs',
  })
  docsUrl?: string | null;

  /** Lien vers le portail du fournisseur; accepte `null` pour l’effacer. */
  @ApiPropertyOptional({
    type: String,
    description: 'URL HTTPS du portail métier du fournisseur.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
    example: 'https://example.test/portal',
  })
  portalUrl?: string | null;

  /** Motif non vide justifiant l’évaluation de disponibilité. */
  @ApiProperty({
    type: String,
    description:
      'Note non vide expliquant l’évaluation actuelle de disponibilité API.',
    minLength: 1,
    maxLength: 10_000,
    example:
      'La documentation publique a été vérifiée par l’équipe intégrations.',
  })
  evidenceNote!: string;

  /** Sources HTTPS consultées; requises si l’état API n’est pas `unknown`. */
  @ApiPropertyOptional({
    type: [String],
    description:
      'URLs HTTPS des sources justifiant l’état API; au moins une hors état unknown.',
    items: { type: 'string', format: 'uri', pattern: HTTPS_URL_PATTERN },
    maxItems: 100,
    default: [],
    example: ['https://example.test/docs'],
  })
  evidenceUrls?: string[];

  /** Date ISO `YYYY-MM-DD` de vérification des éléments de preuve. */
  @ApiProperty({
    type: String,
    description:
      'Date de la dernière vérification des preuves, au format ISO 8601.',
    format: 'date',
    example: '2026-01-15',
  })
  verifiedOn!: string;

  /** Accroche courte du catalogue, au plus 140 caractères. */
  @ApiPropertyOptional({
    type: String,
    description: 'Résumé facultatif affiché sur les cartes du catalogue.',
    maxLength: 140,
    nullable: true,
    example: 'Déclarations fiscales en ligne.',
  })
  shortSummary?: string | null;

  /** Description longue, éventuellement rédigée en Markdown. */
  @ApiPropertyOptional({
    type: String,
    description: 'Description éditoriale détaillée du fournisseur.',
    maxLength: 20_000,
    nullable: true,
  })
  description?: string | null;

  /** URL HTTPS de l’image de marque principale. */
  @ApiPropertyOptional({
    type: String,
    description: 'URL HTTPS de l’image du logo.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
  })
  logoUrl?: string | null;

  /** URL HTTPS d’une image de couverture facultative. */
  @ApiPropertyOptional({
    type: String,
    description: 'URL HTTPS de l’image de couverture.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
  })
  coverUrl?: string | null;

  /** Adresse électronique de contact publique. */
  @ApiPropertyOptional({
    type: String,
    description: 'Adresse de contact du fournisseur.',
    format: 'email',
    nullable: true,
    example: 'support@example.test',
  })
  contactEmail?: string | null;

  /** Page HTTPS de contact ou de support. */
  @ApiPropertyOptional({
    type: String,
    description: 'URL HTTPS de contact ou d’assistance.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
  })
  contactUrl?: string | null;

  /** Définit la visibilité dans le catalogue public; valeur par défaut false. */
  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Indique si le fournisseur est visible dans le catalogue public.',
    default: false,
    example: false,
  })
  isPublic?: boolean;

  /** Définit l’affichage prioritaire; valeur par défaut false. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Indique si le fournisseur doit être mis en avant.',
    default: false,
    example: false,
  })
  isFeatured?: boolean;

  /** Ordre d’affichage entier signé sur 16 bits; valeur par défaut zéro. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Ordre de tri croissant utilisé dans les listes du catalogue.',
    minimum: -32_768,
    maximum: 32_767,
    default: 0,
    example: 10,
  })
  sortOrder?: number;
}

/**
 * Représentation OpenAPI du patch fournisseur.
 *
 * Chaque propriété est facultative; les champs nullable acceptent `null`
 * pour effacer une valeur, tandis qu’un objet vide est rejeté par Zod.
 */
export class UpdateProviderRequest {
  /** Remplace le code stable du fournisseur. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Nouveau code stable, composé de minuscules, chiffres et underscores.',
    minLength: 1,
    maxLength: 100,
    pattern: PROVIDER_CODE_PATTERN.source,
    example: 'tax_portal_cm',
  })
  code?: string;

  /** Remplace le nom affiché. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouveau nom lisible du fournisseur.',
    minLength: 1,
    maxLength: 255,
    example: 'Portail fiscal du Cameroun',
  })
  name?: string;

  /** Remplace la famille fonctionnelle. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle famille fonctionnelle du fournisseur.',
    enum: INTEGRATION_KINDS,
  })
  kind?: IntegrationKind;

  /** Remplace les pays couverts par le fournisseur. */
  @ApiPropertyOptional({
    type: [String],
    description: 'Nouvelle liste de codes pays ISO 3166-1 alpha-2.',
    items: { type: 'string', pattern: COUNTRY_CODE_PATTERN.source },
    maxItems: 300,
    uniqueItems: true,
    example: ['CM', 'CG'],
  })
  countryCodes?: string[];

  /** Remplace l’évaluation de disponibilité de l’API. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvel état de disponibilité de l’API.',
    enum: API_AVAILABILITIES,
  })
  apiAvailability?: ApiAvailability;

  /** Remplace ou efface la documentation officielle. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle URL HTTPS de documentation, ou null pour l’effacer.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
  })
  docsUrl?: string | null;

  /** Remplace ou efface le portail du fournisseur. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle URL HTTPS du portail, ou null pour l’effacer.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
  })
  portalUrl?: string | null;

  /** Remplace le motif de l’évaluation courante. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle justification non vide de l’évaluation API.',
    minLength: 1,
    maxLength: 10_000,
  })
  evidenceNote?: string;

  /** Remplace les liens de preuve; leur cohérence est vérifiée avec le statut final. */
  @ApiPropertyOptional({
    type: [String],
    description: 'Nouvelles URLs HTTPS des sources de preuve.',
    items: { type: 'string', format: 'uri', pattern: HTTPS_URL_PATTERN },
    maxItems: 100,
  })
  evidenceUrls?: string[];

  /** Remplace la date de vérification des preuves. */
  @ApiPropertyOptional({
    type: String,
    description: 'Date de vérification au format ISO 8601 `YYYY-MM-DD`.',
    format: 'date',
    example: '2026-01-15',
  })
  verifiedOn?: string;

  /** Remplace ou efface l’accroche courte du catalogue. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Résumé court, limité à 140 caractères, ou null pour l’effacer.',
    maxLength: 140,
    nullable: true,
  })
  shortSummary?: string | null;

  /** Remplace ou efface la description longue. */
  @ApiPropertyOptional({
    type: String,
    description: 'Description éditoriale détaillée, ou null pour l’effacer.',
    maxLength: 20_000,
    nullable: true,
  })
  description?: string | null;

  /** Remplace ou efface l’image du logo. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle URL HTTPS du logo, ou null pour l’effacer.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
  })
  logoUrl?: string | null;

  /** Remplace ou efface l’image de couverture. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle URL HTTPS de couverture, ou null pour l’effacer.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
  })
  coverUrl?: string | null;

  /** Remplace ou efface l’adresse de contact. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Nouvelle adresse électronique de contact, ou null pour l’effacer.',
    format: 'email',
    nullable: true,
  })
  contactEmail?: string | null;

  /** Remplace ou efface la page de contact. */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle URL HTTPS de contact, ou null pour l’effacer.',
    format: 'uri',
    pattern: HTTPS_URL_PATTERN,
    nullable: true,
  })
  contactUrl?: string | null;

  /** Remplace la visibilité publique du fournisseur. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Nouvelle visibilité dans le catalogue public.',
  })
  isPublic?: boolean;

  /** Remplace l’état de mise en avant du fournisseur. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Nouvel état de mise en avant du fournisseur.',
  })
  isFeatured?: boolean;

  /** Remplace la position de tri. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nouvelle position de tri croissant.',
    minimum: -32_768,
    maximum: 32_767,
  })
  sortOrder?: number;
}

/** Paramètres OpenAPI de recherche, filtrage et pagination du catalogue. */
export class ListProvidersQueryDto {
  /** Nombre maximal de fournisseurs retournés (défaut 50, maximum 200). */
  @ApiPropertyOptional({
    type: Number,
    description: 'Taille de la page; comprise entre 1 et 200.',
    minimum: 1,
    maximum: 200,
    default: 50,
    example: 50,
  })
  limit?: number;

  /** Curseur opaque issu de `nextCursor` dans la réponse précédente. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Curseur opaque de la page précédente; omettre pour la première page.',
    minLength: 1,
    maxLength: 2_000,
  })
  cursor?: string;

  /** Recherche insensible à la casse sur le code et le nom du fournisseur. */
  @ApiPropertyOptional({
    type: String,
    description: 'Recherche partielle dans le code stable et le nom.',
    minLength: 1,
    maxLength: 100,
    example: 'tax',
  })
  q?: string;

  /** Limite les résultats à une famille fonctionnelle. */
  @ApiPropertyOptional({
    type: String,
    description: 'Famille fonctionnelle à inclure dans les résultats.',
    enum: INTEGRATION_KINDS,
  })
  kind?: IntegrationKind;

  /** Limite les résultats à une appréciation API. */
  @ApiPropertyOptional({
    type: String,
    description: 'État de disponibilité API à inclure dans les résultats.',
    enum: API_AVAILABILITIES,
  })
  apiAvailability?: ApiAvailability;

  /** Filtre textuel de visibilité publique. */
  @ApiPropertyOptional({
    type: String,
    description: 'Filtre les fournisseurs visibles dans le catalogue public.',
    enum: ['true', 'false'],
    example: 'true',
  })
  isPublic?: 'true' | 'false';

  /** Filtre textuel de mise en avant. */
  @ApiPropertyOptional({
    type: String,
    description: 'Filtre les fournisseurs mis en avant.',
    enum: ['true', 'false'],
    example: 'false',
  })
  isFeatured?: 'true' | 'false';
}

/**
 * Projection OpenAPI d’un fournisseur.
 *
 * Les propriétés nullables restent requises dans chaque réponse : `null`
 * signifie que la colonne n’a pas de valeur, et non que le champ est omis.
 */
export class ProviderResponse {
  /** Identifiant UUID du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Identifiant UUID du fournisseur.',
    format: 'uuid',
    example: '7d521471-34ae-43bf-8ccf-2ad0d8459084',
  })
  id!: string;

  /** Code stable du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Code stable utilisé par les intégrations.',
    pattern: PROVIDER_CODE_PATTERN.source,
    example: 'tax_portal_cm',
  })
  code!: string;

  /** Nom lisible du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Nom lisible du fournisseur.',
    example: 'Portail fiscal du Cameroun',
  })
  name!: string;

  /** Famille fonctionnelle du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Famille fonctionnelle du fournisseur.',
    enum: INTEGRATION_KINDS,
    example: 'tax_administration',
  })
  kind!: IntegrationKind;

  /** Codes pays pris en charge. */
  @ApiProperty({
    type: [String],
    description: 'Codes pays ISO 3166-1 alpha-2 pris en charge.',
    items: { type: 'string', pattern: COUNTRY_CODE_PATTERN.source },
    example: ['CM'],
  })
  countryCodes!: string[];

  /** État de disponibilité API et de vérification des sources. */
  @ApiProperty({
    type: String,
    description:
      'Niveau de disponibilité API établi par les éléments de preuve.',
    enum: API_AVAILABILITIES,
    example: 'public_documented',
  })
  apiAvailability!: ApiAvailability;

  /** Documentation technique, ou `null` si aucune URL n’est enregistrée. */
  @ApiProperty({
    type: String,
    description: 'URL HTTPS de documentation; null si non renseignée.',
    format: 'uri',
    nullable: true,
    example: 'https://example.test/docs',
  })
  docsUrl!: string | null;

  /** Portail métier, ou `null` si aucun portail n’est enregistré. */
  @ApiProperty({
    type: String,
    description: 'URL HTTPS du portail fournisseur; null si non renseignée.',
    format: 'uri',
    nullable: true,
    example: 'https://example.test/portal',
  })
  portalUrl!: string | null;

  /** Motif de l’évaluation de disponibilité API. */
  @ApiProperty({
    type: String,
    description: 'Justification éditoriale de l’état de disponibilité API.',
    example: 'La documentation publique a été vérifiée.',
  })
  evidenceNote!: string;

  /** Sources consultées pour justifier l’évaluation API. */
  @ApiProperty({
    type: [String],
    description: 'URLs HTTPS des sources de vérification.',
    items: { type: 'string', format: 'uri' },
    example: ['https://example.test/docs'],
  })
  evidenceUrls!: string[];

  /** Date ISO de la dernière vérification des sources. */
  @ApiProperty({
    type: String,
    description: 'Date de vérification au format ISO 8601.',
    format: 'date',
    example: '2026-01-15',
  })
  verifiedOn!: string;

  /** Accroche courte, ou `null` lorsqu’elle n’est pas renseignée. */
  @ApiProperty({
    type: String,
    description: 'Résumé court du catalogue; null si non renseigné.',
    maxLength: 140,
    nullable: true,
    example: 'Déclarations fiscales en ligne.',
  })
  shortSummary!: string | null;

  /** Description longue, ou `null` lorsqu’elle n’est pas renseignée. */
  @ApiProperty({
    type: String,
    description:
      'Description éditoriale du fournisseur; null si non renseignée.',
    nullable: true,
  })
  description!: string | null;

  /** URL du logo, ou `null` lorsqu’elle n’est pas renseignée. */
  @ApiProperty({
    type: String,
    description: 'URL HTTPS du logo; null si non renseignée.',
    format: 'uri',
    nullable: true,
  })
  logoUrl!: string | null;

  /** URL de couverture, ou `null` lorsqu’elle n’est pas renseignée. */
  @ApiProperty({
    type: String,
    description: 'URL HTTPS de couverture; null si non renseignée.',
    format: 'uri',
    nullable: true,
  })
  coverUrl!: string | null;

  /** Adresse de contact, ou `null` lorsqu’elle n’est pas renseignée. */
  @ApiProperty({
    type: String,
    description: 'Adresse électronique de contact; null si non renseignée.',
    format: 'email',
    nullable: true,
  })
  contactEmail!: string | null;

  /** Page de contact, ou `null` lorsqu’elle n’est pas renseignée. */
  @ApiProperty({
    type: String,
    description: 'URL HTTPS de contact; null si non renseignée.',
    format: 'uri',
    nullable: true,
  })
  contactUrl!: string | null;

  /** Indique si le fournisseur est publié dans le catalogue public. */
  @ApiProperty({
    type: Boolean,
    description:
      'Indique si le fournisseur est visible dans le catalogue public.',
    example: false,
  })
  isPublic!: boolean;

  /** Indique si le fournisseur est mis en avant. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si le fournisseur est mis en avant.',
    example: false,
  })
  isFeatured!: boolean;

  /** Priorité d’affichage dans le catalogue. */
  @ApiProperty({
    type: Number,
    description: 'Ordre de tri croissant du fournisseur.',
    minimum: -32_768,
    maximum: 32_767,
    example: 0,
  })
  sortOrder!: number;

  /** Horodatage UTC de création du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Horodatage UTC de création au format ISO 8601.',
    format: 'date-time',
    example: '2026-01-15T12:30:00.000Z',
  })
  createdAt!: string;
}

/** Enveloppe OpenAPI de la liste de fournisseurs paginée. */
export class ListProvidersResponseDto {
  /** Fournisseurs de la page courante, triés par date et UUID décroissants. */
  @ApiProperty({
    type: [ProviderResponse],
    description: 'Fournisseurs de la page courante.',
  })
  items!: ProviderResponse[];

  /** Curseur de continuation; `null` indique la fin du catalogue. */
  @ApiProperty({
    type: String,
    description: 'Curseur à envoyer comme `cursor`, ou null en fin de liste.',
    nullable: true,
    example:
      'eyJjcmVhdGVkQXQiOiIyMDI2LTAxLTE1VDAwOjAwOjAwLjAwMFoiLCJpZCI6IjdkNTIxNDcxLTM0YWUtNDNiZi04Y2NmLTJhZDBkODQ1OTA4NCJ9',
  })
  nextCursor!: string | null;
}
