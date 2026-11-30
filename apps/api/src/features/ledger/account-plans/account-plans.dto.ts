import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

export const ACCOUNT_PLAN_STATUSES = ['draft', 'validated', 'retired'] as const;

const accountPlanFields = {
  code: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9_]+$/),
  version: z.string().trim().min(1).max(20),
  name: z.string().trim().min(1).max(200),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable()
    .optional(),
  sourceReference: z.string().trim().min(1).max(1000).nullable().optional(),
};

export const CreateAccountPlanSchema = z.object(accountPlanFields).strict();

export const UpdateAccountPlanSchema = z
  .object({
    name: accountPlanFields.name.optional(),
    countryCode: accountPlanFields.countryCode,
    sourceReference: accountPlanFields.sourceReference,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Au moins un champ doit être modifié.',
  });

export const ListAccountPlansQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(200).default(50),
    cursor: z.string().optional(),
    status: z.enum(ACCOUNT_PLAN_STATUSES).optional(),
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    q: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

export type AccountPlanStatus = (typeof ACCOUNT_PLAN_STATUSES)[number];
export type CreateAccountPlanDto = z.infer<typeof CreateAccountPlanSchema>;
export type UpdateAccountPlanDto = z.infer<typeof UpdateAccountPlanSchema>;
export type ListAccountPlansQuery = z.infer<typeof ListAccountPlansQuerySchema>;

export class CreateAccountPlanRequest {
  @ApiProperty({ example: 'ohada', pattern: '^[a-z0-9_]+$' })
  code!: string;

  @ApiProperty({ example: '2017', maxLength: 20 })
  version!: string;

  @ApiProperty({ example: 'Système comptable OHADA', maxLength: 200 })
  name!: string;

  @ApiPropertyOptional({ type: String, example: 'CM', nullable: true })
  countryCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: 'Acte uniforme OHADA relatif au droit comptable',
    nullable: true,
  })
  sourceReference?: string | null;
}

export class UpdateAccountPlanRequest {
  @ApiPropertyOptional({
    type: String,
    example: 'Système comptable OHADA révisé',
  })
  name?: string;

  @ApiPropertyOptional({ type: String, example: 'CM', nullable: true })
  countryCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    example: 'Acte uniforme OHADA révisé',
    nullable: true,
  })
  sourceReference?: string | null;
}

export class AccountPlanResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ohada' })
  code!: string;

  @ApiProperty({ example: '2017' })
  version!: string;

  @ApiProperty({ example: 'Système comptable OHADA' })
  name!: string;

  @ApiProperty({ type: String, example: 'CM', nullable: true })
  countryCode!: string | null;

  @ApiProperty({ enum: ACCOUNT_PLAN_STATUSES, example: 'draft' })
  status!: AccountPlanStatus;

  @ApiProperty({ type: String, example: 'Acte uniforme OHADA', nullable: true })
  sourceReference!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  validatedBy!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  validatedAt!: string | null;

  @ApiProperty({ format: 'uuid' })
  createdBy!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class ListAccountPlansQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 50 })
  limit?: number;

  @ApiPropertyOptional({ type: String })
  cursor?: string;

  @ApiPropertyOptional({ type: String, enum: ACCOUNT_PLAN_STATUSES })
  status?: AccountPlanStatus;

  @ApiPropertyOptional({
    type: String,
    example: 'CM',
    pattern: '^[A-Z]{2}$',
  })
  countryCode?: string;

  @ApiPropertyOptional({ type: String, example: 'OHADA' })
  q?: string;
}

export class ListAccountPlansResponseDto {
  @ApiProperty({ type: [AccountPlanResponse] })
  items!: AccountPlanResponse[];

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}
