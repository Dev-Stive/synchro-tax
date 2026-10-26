/**
 * Rôle : Schémas Zod + DTO OpenAPI de `invitations`. Aligné sur la
 * migration 0024 : `invitation_kind` (`staff` | `customer` | `supplier`)
 * + `role_id` nullable (NULL pour customer/supplier, NOT NULL pour staff —
 * garanti par la contrainte `invitations_role_kind`).
 *
 * ⚠️ Le type `InvitationKind` est LA référence partagée par tous les
 *    use-cases d'invitation (preview, accept, list). Toute évolution de
 *    l'enum SQL doit être répercutée ici.
 *
 * Dépend de :
 *   - `apps/api/src/features/organizations/invitations/invitations.repository.ts`
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de `id` / `organization_id` /
 *     `invited_by` / `token_hash` / `accepted_at` / `accepted_by` /
 *     `revoked_at` — ces colonnes sont posées par le service ou la base.
 *   - `kind=staff` exige `roleId` non-null, `kind=customer|supplier` exige
 *     `roleId` null (contrainte DB `invitations_role_kind`).
 *   - `inviteeEmail` OU `inviteePhone` requis (CHECK `invitations_target`).
 *   - `expiresInSeconds` : 1 h minimum, 30 j maximum (contrainte métier).
 *
 * Migrations d'origine : 0003_organizations_access, 0024_organization_marketplace
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES PARTAGÉES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Nature de l'invitation — aligné sur `invitations.invitation_kind` (0024).
 *
 * - `staff` : collaborateur/comptable — reçoit un `organization_membership`
 *   + un `access_grant` sur le `role_id` fourni à la création.
 * - `customer` : client final — reçoit un `business_party` (`is_customer`).
 * - `supplier` : fournisseur — reçoit un `business_party` (`is_supplier`).
 */
export const INVITATION_KINDS = ['staff', 'customer', 'supplier'] as const;
export type InvitationKind = (typeof INVITATION_KINDS)[number];

/** Statut calculé d'une invitation (jamais stocké). */
export const INVITATION_STATUSES = [
  'pending',
  'accepted',
  'revoked',
  'expired',
] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_E164_REGEX = /^\+[1-9][0-9]{7,14}$/;
const MIN_TTL_SECONDS = 3600; // 1 h
const MAX_TTL_SECONDS = 30 * 24 * 3600; // 30 j

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — SOURCE DE VÉRITÉ RUNTIME
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Création d'une invitation.
 *
 * **Règles de cohérence (refine)** :
 *   - `inviteeEmail` OU `inviteePhone` au moins un des deux (CHECK DB).
 *   - `kind=staff` ⟺ `roleId` non-null (CHECK DB `invitations_role_kind`).
 *   - `periodFrom ≤ periodTo` si les deux fournis (CHECK DB `invitations_period`).
 *
 * `tokenHash` n'est PAS exposé — il est calculé par `InviteMemberUseCase`
 * (HMAC SHA-256 du jeton brut) et jamais retourné au client.
 */
export const CreateInvitationsSchema = z
  .object({
    invitationKind: z.enum(INVITATION_KINDS).default('staff'),
    inviteeEmail: z.string().trim().toLowerCase().regex(EMAIL_REGEX).optional(),
    inviteePhone: z.string().trim().regex(PHONE_E164_REGEX).optional(),
    roleId: z.string().uuid().nullable().optional(),
    periodFrom: z.string().date().nullable().optional(),
    periodTo: z.string().date().nullable().optional(),
    expiresInSeconds: z
      .number()
      .int()
      .min(MIN_TTL_SECONDS)
      .max(MAX_TTL_SECONDS)
      .default(7 * 24 * 3600),
  })
  .strict()
  .refine((d) => Boolean(d.inviteeEmail) || Boolean(d.inviteePhone), {
    message: 'Au moins un email ou un téléphone est requis',
    path: ['inviteeEmail'],
  })
  .refine((d) => (d.invitationKind === 'staff') === Boolean(d.roleId), {
    message:
      '`roleId` est requis pour `staff`, interdit pour `customer`/`supplier`',
    path: ['roleId'],
  })
  .refine((d) => !(d.periodFrom && d.periodTo) || d.periodFrom <= d.periodTo, {
    message: '`periodFrom` doit être ≤ `periodTo`',
    path: ['periodTo'],
  });

export type CreateInvitationsDto = z.infer<typeof CreateInvitationsSchema>;

/**
 * Mise à jour d'une invitation — uniquement `periodFrom`/`periodTo`/TTL.
 *
 * Le `kind`, les contacts, le rôle et le jeton ne sont PAS modifiables
 * (immutables après création). Pour changer de nature, révoquer + recréer.
 */
export const UpdateInvitationsSchema = z
  .object({
    periodFrom: z.string().date().nullable().optional(),
    periodTo: z.string().date().nullable().optional(),
    expiresInSeconds: z
      .number()
      .int()
      .min(MIN_TTL_SECONDS)
      .max(MAX_TTL_SECONDS)
      .optional(),
  })
  .strict();

export type UpdateInvitationsDto = z.infer<typeof UpdateInvitationsSchema>;

/** Filtre de liste. */
export const ListInvitationsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(200).default(50),
    cursor: z.string().uuid().optional(),
    kind: z.enum(INVITATION_KINDS).optional(),
    status: z.enum(INVITATION_STATUSES).optional(),
  })
  .strict();

export type ListInvitationsQuery = z.infer<typeof ListInvitationsQuerySchema>;

// ══════════════════════════════════════════════════════════════════════════════
// DTO OPENAPI (réponses)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse de `GET /v1/invitations/:token/preview` — métadonnées exposées
 * AVANT authentification. Ne contient aucun identifiant sensible (pas de
 * `roleId`, pas de `tokenHash`).
 */
export class PreviewInvitationResponseDto {
  @ApiProperty({ format: 'uuid' }) organizationId!: string;
  @ApiPropertyOptional({ nullable: true }) organizationSlug!: string | null;
  @ApiProperty() organizationName!: string;
  @ApiPropertyOptional({ nullable: true }) organizationLogoUrl!: string | null;
  @ApiProperty({ enum: INVITATION_KINDS }) kind!: InvitationKind;
  @ApiPropertyOptional({ nullable: true }) roleCode!: string | null;
  @ApiPropertyOptional({ nullable: true }) inviteeEmail!: string | null;
  @ApiPropertyOptional({ nullable: true }) inviteePhone!: string | null;
  @ApiProperty({ format: 'date-time' }) expiresAt!: string;
}

/**
 * Réponse de `POST /v1/invitations/:token/accept`.
 *
 * `resourceId` pointe vers l'entité créée :
 *   - `organization_memberships.id` pour staff
 *   - `business_parties.id` pour customer/supplier
 */
export class AcceptInvitationResponseDto {
  @ApiProperty({ format: 'uuid' }) organizationId!: string;
  @ApiPropertyOptional({ nullable: true }) organizationSlug!: string | null;
  @ApiProperty({ enum: INVITATION_KINDS }) kind!: InvitationKind;
  @ApiProperty({ format: 'uuid' }) resourceId!: string;
}
