/**
 * Contrats HTTP du référentiel sectoriel CNPS du Cameroun.
 *
 * Les taux d'accident du travail sont conservés comme chaînes décimales afin
 * d'éviter toute perte de précision entre PostgreSQL et tax-engine.
 */
import { ApiProperty } from '@nestjs/swagger';
import { z } from 'zod';

/** Groupes de risque pris en charge par le barème CNPS camerounais. */
export const CNPS_RISK_GROUPS = ['A', 'B', 'C'] as const;

/** Taux AT autorisés par le barème CNPS et la contrainte SQL. */
export const CNPS_AT_RATES = ['0.0175', '0.025', '0.05'] as const;

/** Code technique stable d'un secteur. */
export const CnpsSectorCodeSchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[a-z][a-z0-9_]*$/);

/** Corps validé pour créer un secteur de risque CNPS. */
export const CreateCnpsSectorRiskGroupSchema = z
  .object({
    sectorCode: CnpsSectorCodeSchema,
    sectorLabel: z.string().trim().min(1).max(160),
    riskGroup: z.enum(CNPS_RISK_GROUPS),
    atRate: z.enum(CNPS_AT_RATES),
  })
  .strict();

/** Corps validé pour modifier les données éditables d'un secteur existant. */
export const UpdateCnpsSectorRiskGroupSchema = z
  .object({
    sectorLabel: z.string().trim().min(1).max(160).optional(),
    riskGroup: z.enum(CNPS_RISK_GROUPS).optional(),
    atRate: z.enum(CNPS_AT_RATES).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Au moins un champ modifiable est requis.',
  });

/** Type inféré du corps de création après validation Zod. */
export type CreateCnpsSectorRiskGroupDto = z.infer<
  typeof CreateCnpsSectorRiskGroupSchema
>;

/** Type inféré du corps de mise à jour après validation Zod. */
export type UpdateCnpsSectorRiskGroupDto = z.infer<
  typeof UpdateCnpsSectorRiskGroupSchema
>;

/** Champs JSON documentés pour créer un secteur CNPS. */
export class CreateCnpsSectorRiskGroupRequest {
  @ApiProperty({
    minLength: 2,
    maxLength: 64,
    pattern: '^[a-z][a-z0-9_]*$',
    example: 'commerce',
    description: 'Code stable en minuscules, sans espace ni accent.',
  })
  sectorCode!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 160,
    example: 'Commerce de gros et de détail',
  })
  sectorLabel!: string;

  @ApiProperty({ enum: CNPS_RISK_GROUPS, example: 'A' })
  riskGroup!: (typeof CNPS_RISK_GROUPS)[number];

  @ApiProperty({ enum: CNPS_AT_RATES, example: '0.0175' })
  atRate!: (typeof CNPS_AT_RATES)[number];
}

/** Champs JSON documentés pour modifier un secteur CNPS. */
export class UpdateCnpsSectorRiskGroupRequest {
  @ApiProperty({
    minLength: 1,
    maxLength: 160,
    required: false,
    example: 'Commerce de gros et de détail',
  })
  sectorLabel?: string;

  @ApiProperty({ enum: CNPS_RISK_GROUPS, required: false })
  riskGroup?: (typeof CNPS_RISK_GROUPS)[number];

  @ApiProperty({ enum: CNPS_AT_RATES, required: false })
  atRate?: (typeof CNPS_AT_RATES)[number];
}

/** Projection complète d'une affectation de secteur au barème CNPS. */
export class CnpsSectorRiskGroupResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minLength: 2, maxLength: 2, example: 'CM' })
  countryCode!: string;

  @ApiProperty({ example: 'commerce' })
  sectorCode!: string;

  @ApiProperty({ example: 'Commerce de gros et de détail' })
  sectorLabel!: string;

  @ApiProperty({ enum: CNPS_RISK_GROUPS })
  riskGroup!: (typeof CNPS_RISK_GROUPS)[number];

  @ApiProperty({ enum: CNPS_AT_RATES, example: '0.0175' })
  atRate!: (typeof CNPS_AT_RATES)[number];

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

/** Réponse de la liste complète pour le pays fiscal actif. */
export class ListCnpsSectorRiskGroupsResponse {
  @ApiProperty({ type: [CnpsSectorRiskGroupResponse] })
  items!: CnpsSectorRiskGroupResponse[];
}
