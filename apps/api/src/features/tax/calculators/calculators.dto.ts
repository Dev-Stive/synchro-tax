/**
 * Contrats de lecture du registre de calculateurs fiscaux.
 *
 * Les calculateurs sont un catalogue technique alimenté par les migrations.
 * Leur configuration n'est pas modifiable via cette ressource; les
 * paramètres propres à une règle restent dans `tax_rules`.
 *
 * Ressources DB représentées : `tax_calculators`, `tax_rules`.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

/** Types techniques autorisés dans le catalogue migré. */
export const TAX_CALCULATOR_KINDS = [
  'progressive',
  'percentage',
  'composite',
  'threshold',
  'special',
] as const;

/** Codes lisibles du registre, validés avant leur usage dans une requête. */
export const TaxCalculatorCodeSchema = z
  .string()
  .min(3)
  .max(64)
  .regex(/^[a-z][a-z0-9_]*$/);

/** Filtres et paramètres de pagination du registre technique. */
export const ListTaxCalculatorsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(200).optional().default(50),
    cursor: z.string().min(1).max(2048).optional(),
    kind: z.enum(TAX_CALCULATOR_KINDS).optional(),
    q: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

/** Filtres validés par le contrôleur. */
export type ListTaxCalculatorsQuery = z.infer<
  typeof ListTaxCalculatorsQuerySchema
>;

/** Paramètres OpenAPI des filtres et de la pagination du catalogue. */
export class ListTaxCalculatorsQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 200,
    default: 50,
    description: 'Nombre maximal de calculateurs retournés.',
  })
  limit?: number;

  @ApiPropertyOptional({
    maxLength: 2048,
    description: 'Curseur opaque reçu dans nextCursor sur une page précédente.',
  })
  cursor?: string;

  @ApiPropertyOptional({ enum: TAX_CALCULATOR_KINDS })
  kind?: (typeof TAX_CALCULATOR_KINDS)[number];

  @ApiPropertyOptional({
    maxLength: 120,
    description:
      'Recherche dans le code, le nom ou la description du calculateur.',
  })
  q?: string;
}

/** Projection complète d'un calculateur disponible dans le moteur fiscal. */
export class TaxCalculatorCatalogResponse {
  @ApiProperty({ description: 'Code stable utilisé par les règles fiscales.' })
  code!: string;

  @ApiProperty({
    description: 'Nom du calculateur dans le catalogue de référence.',
  })
  name!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Description technique du comportement pris en charge.',
  })
  description!: string | null;

  @ApiProperty({ enum: TAX_CALCULATOR_KINDS })
  kind!: (typeof TAX_CALCULATOR_KINDS)[number];

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Configuration statique fournie au moteur fiscal.',
  })
  config!: Record<string, unknown>;

  @ApiProperty({
    minimum: 0,
    description: 'Nombre de règles qui utilisent ce calculateur.',
  })
  rulesCount!: number;

  @ApiProperty({
    format: 'date-time',
    description: 'Date d’ajout au catalogue.',
  })
  createdAt!: string;
}

/** Page du registre technique des calculateurs. */
export class ListTaxCalculatorsResponse {
  @ApiProperty({ type: [TaxCalculatorCatalogResponse] })
  items!: TaxCalculatorCatalogResponse[];

  @ApiProperty({ minimum: 0 })
  total!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Curseur opaque de la page suivante, ou null en fin de liste.',
  })
  nextCursor!: string | null;
}
