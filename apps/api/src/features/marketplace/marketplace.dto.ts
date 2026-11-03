/**
 * Rôle : DTOs publics de la marketplace. Expose uniquement les colonnes
 * marketables (via `v_public_organizations` — 0024) — jamais `address`,
 * `legal_name` brut (kind=individual), ni `organization_identifiers`.
 *
 * ⚠️ Cette façade est `@Public()` : lecture anonyme. Les schémas Zod sont
 *    la source de vérité runtime ; les classes class-validator ne servent
 *    qu'à OpenAPI.
 *
 * Dépend de : zod, @nestjs/swagger, class-validator
 * Ressources DB touchées : v_public_organizations (SELECT via le service)
 * Migration d'origine : 0024
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBooleanString,
  IsIn,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { z } from 'zod';

// ── Query de liste ────────────────────────────────────────────────────────
export const ListMarketplaceQuerySchema = z
  .object({
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    featured: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .default(false),
    search: z.string().trim().min(1).max(100).optional(),
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type ListMarketplaceQuery = z.infer<typeof ListMarketplaceQuerySchema>;

// ── DTO réponse ───────────────────────────────────────────────────────────
export class PublicOrganizationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'acme-cm' }) slug!: string;
  @ApiProperty({ example: 'Acme SARL' }) displayName!: string;
  @ApiPropertyOptional({ nullable: true }) logoUrl!: string | null;
  @ApiPropertyOptional({ nullable: true }) coverUrl!: string | null;
  @ApiPropertyOptional({ nullable: true }) websiteUrl!: string | null;
  @ApiPropertyOptional({ nullable: true }) shortDescription!: string | null;
  @ApiPropertyOptional({ nullable: true }) longDescription!: string | null;
  @ApiPropertyOptional({ nullable: true }) contactEmail!: string | null;
  @ApiPropertyOptional({ nullable: true }) contactPhone!: string | null;
  @ApiProperty() countryCode!: string;
  @ApiPropertyOptional({ nullable: true }) region!: string | null;
  @ApiPropertyOptional({ nullable: true }) city!: string | null;
  @ApiPropertyOptional({ nullable: true }) theme!: Record<
    string,
    unknown
  > | null;
  @ApiPropertyOptional({ nullable: true }) loginHeroText!: string | null;
  @ApiPropertyOptional({ nullable: true }) loginBackgroundUrl!: string | null;
  @ApiProperty() isFeatured!: boolean;
  @ApiProperty() sortOrder!: number;
  @ApiProperty({ format: 'date-time' }) marketplacePublishedAt!: string;
}

export class ListMarketplaceResponseDto {
  @ApiProperty({ type: [PublicOrganizationDto] })
  items!: PublicOrganizationDto[];
  @ApiPropertyOptional({ nullable: true }) nextCursor!: string | null;
}

// ── Classe Query pour OpenAPI ─────────────────────────────────────────────
export class ListMarketplaceQueryDto {
  @ApiPropertyOptional({ example: 'CM', pattern: '^[A-Z]{2}$' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  countryCode?: string;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @IsBooleanString()
  featured?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  limit?: number;
}
