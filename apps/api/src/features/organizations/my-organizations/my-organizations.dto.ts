/**
 * Rôle : DTOs de la vue « mes organisations ». Agrège les deux natures
 * d'appartenance :
 *   - `staff` → backoffice `/o/:orgId/*` (membership actif)
 *   - `customer` / `supplier` → portail `/portal/:slug/*` (business_party.user_id)
 *
 * ⚠️ Un compte peut apparaître DEUX FOIS pour la même org (staff ET client).
 *
 * Migration d'origine : 0024
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

export const MyOrganizationKindSchema = z.enum([
  'staff',
  'customer',
  'supplier',
]);
export type MyOrganizationKind = z.infer<typeof MyOrganizationKindSchema>;

export class MyOrganizationItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiPropertyOptional({ nullable: true }) slug!: string | null;
  @ApiProperty() displayName!: string;
  @ApiPropertyOptional({ nullable: true }) logoUrl!: string | null;
  @ApiProperty() countryCode!: string;
  @ApiProperty({ enum: ['staff', 'customer', 'supplier'] })
  kind!: MyOrganizationKind;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date-time' }) joinedAt!: string;
  @ApiPropertyOptional({ nullable: true }) roleCode!: string | null;
}

export class ListMyOrganizationsResponseDto {
  @ApiProperty({ type: [MyOrganizationItemDto] })
  items!: MyOrganizationItemDto[];
}
