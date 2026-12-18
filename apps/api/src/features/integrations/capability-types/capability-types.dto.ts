/**
 * Rôle : contrats runtime Zod et schémas OpenAPI du référentiel global des
 * types de capacité d'intégration.
 *
 * La table est une référence plateforme modifiée par migrations et seeds
 * uniquement. L'API expose donc des projections de lecture, sans DTO de
 * création, de modification ou de suppression.
 *
 * La clé primaire `code` suit exactement le CHECK PostgreSQL
 * `^[a-z]+(\\.[a-z_]+)+$`. La pagination est une pagination keyset `code ASC`,
 * adaptée à ce référentiel sans colonne temporelle ni identifiant UUID.
 *
 * Dépend de `zod`, `@nestjs/swagger` et `class-validator`.
 * Ressources DB représentées : `integration_capability_types`.
 * Migrations d'origine : `0015_integration_routing`,
 * `0021_rls_supabase_hardening`.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

/** Expression identique au CHECK de `integration_capability_types.code`. */
export const CAPABILITY_CODE_REGEX = /^[a-z]+(\.[a-z_]+)+$/;

/** Validation réutilisée par le curseur et le paramètre de détail `:code`. */
export const CapabilityCodeSchema = z
  .string()
  .regex(CAPABILITY_CODE_REGEX, 'Code de capacité invalide.');

/**
 * Filtres de `GET /v1/integrations/capability-types`.
 *
 * Les résultats sont triés par code croissant. Le curseur est le dernier code
 * retourné et `limit` est borné pour éviter de charger le référentiel sans
 * limite.
 */
export const ListCapabilityTypesQuerySchema = z
  .object({
    /** Nombre maximal de lignes retournées (défaut 50, maximum 200). */
    limit: z.coerce.number().int().min(1).max(200).default(50),
    /** Dernier code de la page précédente, pour reprendre après ce code. */
    cursor: CapabilityCodeSchema.optional(),
    /** Filtre exact par catégorie fonctionnelle. */
    category: z.string().trim().min(1).max(80).optional(),
    /** Recherche partielle insensible à la casse sur code, catégorie et description. */
    q: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

/** Type inféré des paramètres validés de la liste. */
export type ListCapabilityTypesQuery = z.infer<
  typeof ListCapabilityTypesQuerySchema
>;

/** Projection publique d'un type de capacité du catalogue. */
export class CapabilityTypeResponse {
  @ApiProperty({
    type: String,
    description: 'Code stable utilisé par les capacités et les routes.',
    pattern: CAPABILITY_CODE_REGEX.source,
    example: 'payment.collect',
  })
  code!: string;

  @ApiProperty({
    type: String,
    description: 'Domaine fonctionnel de la capacité.',
    example: 'payment',
  })
  category!: string;

  @ApiProperty({
    type: String,
    description: 'Description destinée à l’administration et aux formulaires.',
    example: 'Encaisser un paiement auprès d’un prestataire',
  })
  description!: string;
}

/** Paramètres OpenAPI de recherche du référentiel. */
export class ListCapabilityTypesQueryDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 200,
    default: 50,
    description: 'Nombre maximal de lignes retournées.',
  })
  limit?: number;

  @ApiPropertyOptional({
    type: String,
    pattern: CAPABILITY_CODE_REGEX.source,
    description:
      'Code stable du dernier élément reçu; sa valeur exclusive démarre la page suivante.',
    example: 'payment.collect',
  })
  cursor?: string;

  @ApiPropertyOptional({
    type: String,
    minLength: 1,
    maxLength: 80,
    description: 'Filtre exact par catégorie fonctionnelle.',
    example: 'payment',
  })
  category?: string;

  @ApiPropertyOptional({
    type: String,
    minLength: 1,
    maxLength: 120,
    description:
      'Recherche partielle insensible à la casse dans le code, la catégorie et la description.',
    example: 'collect',
  })
  q?: string;
}

/** Enveloppe paginée renvoyée par la liste. */
export class ListCapabilityTypesResponseDto {
  @ApiProperty({
    type: [CapabilityTypeResponse],
    description: 'Types de capacité de la page courante.',
    example: [
      {
        code: 'payment.collect',
        category: 'payment',
        description: 'Encaisser un paiement auprès d’un prestataire',
      },
    ],
  })
  items!: CapabilityTypeResponse[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Code à transmettre comme `cursor`, ou null en fin de liste.',
    example: 'payment.collect',
  })
  nextCursor!: string | null;
}
