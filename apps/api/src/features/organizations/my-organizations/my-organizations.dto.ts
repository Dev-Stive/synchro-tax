/**
 * Rôle : DTOs de la vue « mes organisations ». Agrège les DEUX natures
 * d'appartenance d'un compte dans une seule liste :
 *
 *   - `staff` → backoffice `/o/:orgId/*` — dérivé de
 *     `organization_memberships.status = 'active'`.
 *   - `customer` / `supplier` → portail `/portal/:slug/*` — dérivé de
 *     `business_parties.user_id` non null + `archived_at IS NULL`.
 *
 * ⚠️ **Un compte peut apparaître DEUX FOIS pour la même organisation**
 *    (membre staff **ET** client). C'est intentionnel : les deux lignes
 *    portent des `kind` différents et ouvrent des interfaces
 *    différentes. Le frontend doit router selon `kind` :
 *      - `staff`    → `/o/<orgId>/dashboard` (backoffice)
 *      · `customer` → `/portal/<slug>` (portail client)
 *      · `supplier` → `/portal/<slug>` (portail fournisseur)
 *    Si le frontend veut dédupliquer visuellement, il peut grouper par
 *    `id` et prendre `kind='staff'` en priorité.
 *
 * ⚠️ **Endpoint self-service (`GET /v1/me/organizations`)** — pas de
 *    `:organizationId` dans le path, donc pas de contexte org-scoped.
 *    Le `PermissionsGuard` skippe (membershipId = null).
 *    `ctx.organizationIds` est rempli par le service à partir de
 *    `repo.listUserOrgIds(ctx, userId)` AVANT la lecture, pour que la
 *    RLS laisse passer le JOIN sur `organizations`.
 *
 * ⚠️ **Ne JAMAIS exposer** : `createdBy`, `rowVersion`, `closedAt` brut,
 *    `verificationStatus` — ces données ne concernent pas le
 *    sélecteur d'organisations. Utiliser `OrganizationResponse`
 *    (Vague 1) pour la vue admin complète.
 *
 * Dépend de :
 *   - `zod` (validation runtime — pour l'enum `kind` réutilisable)
 *   - `@nestjs/swagger` (ApiProperty / ApiPropertyOptional — OpenAPI)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access` (memberships)
 *   - `0024_organization_marketplace` (business_parties.user_id + slug +
 *     logo_url)
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES PARTAGÉES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Nature d'appartenance à une organisation, du point de vue
 * **self-service** (vue « mes organisations »).
 *
 * - `staff` : le compte a un `organization_membership.status = 'active'`.
 *   Accès backoffice via `access_grants` (rôle + permissions effectives
 *   calculées par `v_user_effective_permissions`).
 * - `customer` : le compte est lié à une `business_party` avec
 *   `is_customer = true`, dans une organisation dont il n'est **pas**
 *   membre staff. Accès portail uniquement (voir ses factures, ses
 *   paiements — jamais le backoffice).
 * - `supplier` : idem avec `is_supplier = true`.
 *
 * ⚠️ Un même user peut apparaître en `staff` pour l'org A et en
 *    `customer` pour l'org B — deux entrées distinctes dans la liste.
 */
export const MY_ORGANIZATION_KINDS = ['staff', 'customer', 'supplier'] as const;
export type MyOrganizationKind = (typeof MY_ORGANIZATION_KINDS)[number];

/**
 * Schéma Zod de `MyOrganizationKind` — pour réutilisation par les
 * filtres futurs (ex. `?kind=staff`) et la cohérence avec les autres
 * enums de la feature. Aujourd'hui inutilisé en runtime (l'endpoint
 * n'accepte aucun filtre), mais exporté pour éviter la duplication
 * quand un filtre sera ajouté.
 */
export const MyOrganizationKindSchema = z.enum(MY_ORGANIZATION_KINDS);

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Une entrée de la vue « mes organisations ».
 *
 * ⚠️ **Le couple `(id, kind)` est unique** — la même organisation peut
 *    apparaître deux fois si l'utilisateur est à la fois staff et
 *    client. Le frontend doit utiliser `(id, kind)` comme clé de
 *    liste (pas `id` seul).
 */
export class MyOrganizationItemDto {
  @ApiProperty({
    description:
      "UUID de l'organisation. **Non unique dans la liste** — un même " +
      'user peut avoir deux entrées (staff + client) pour la même org.',
    format: 'uuid',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  id!: string;

  /**
   * Slug URL-safe de l'organisation. `null` si l'org n'a jamais été publiée sur la marketplace
   * (obligatoire pour construire un lien `/portal/<slug>` côté customer/supplier).
   */
  @ApiPropertyOptional({
    type: String,
    description:
      "Slug URL-safe de l'organisation. `null` si l'org n'a jamais été " +
      'publiée sur la marketplace (obligatoire pour construire un lien ' +
      '`/portal/<slug>` côté customer/supplier).',
    nullable: true,
    example: 'acme-cm',
  })
  slug!: string | null;

  @ApiProperty({
    description: "Nom d'affichage (`tradeName` si présent, sinon `legalName`).",
    example: 'Acme SARL',
  })
  displayName!: string;

  /**
   * URL HTTPS du logo de l'organisation (branding 0024). `null` si l'organisation n'a pas téléversé de
   * logo.
   */
  @ApiPropertyOptional({
    type: String,
    description:
      "URL HTTPS du logo de l'organisation (branding 0024). `null` si " +
      "l'organisation n'a pas téléversé de logo.",
    nullable: true,
    format: 'uri',
  })
  logoUrl!: string | null;

  @ApiProperty({
    description:
      "Code pays ISO 3166-1 alpha-2 de l'organisation (pour afficher " +
      'un drapeau ou grouper par pays dans le sélecteur).',
    pattern: '^[A-Z]{2}$',
    example: 'CM',
  })
  countryCode!: string;

  @ApiProperty({
    description:
      "Nature de l'appartenance. Détermine vers quelle interface router : " +
      '`staff` → `/o/<orgId>/dashboard`, `customer`/`supplier` → ' +
      '`/portal/<slug>`.',
    enum: MY_ORGANIZATION_KINDS,
    example: 'staff',
  })
  kind!: MyOrganizationKind;

  @ApiProperty({
    description:
      "Statut de l'appartenance. Toujours `active` en pratique (le " +
      'repository filtre les status ≠ actifs) — exposé pour cohérence ' +
      'future (suspension affichée en grisé).',
    example: 'active',
  })
  status!: string;

  @ApiProperty({
    description:
      "Date d'adhésion. Pour `kind=staff` : `organization_memberships.joined_at`. " +
      'Pour `kind=customer|supplier` : `business_parties.signup_at` (fallback ' +
      '`created_at` si `signup_at` null — cas des parties créées manuellement).',
    format: 'date-time',
    example: '2026-01-15T08:00:00.000Z',
  })
  joinedAt!: string;

  /**
   * Code du rôle principal (uniquement pour `kind=staff`). Premier `role.code` parmi les `access_grants`
   * actifs triés par date d'octroi. `null` pour customer/supplier, ou si le membre staff n'a encore
   * aucun grant actif (cas transitoire après acceptation d'invitation mais avant attribution du rôle).
   */
  @ApiPropertyOptional({
    type: String,
    description:
      'Code du rôle principal (uniquement pour `kind=staff`). Premier ' +
      "`role.code` parmi les `access_grants` actifs triés par date d'octroi. " +
      "`null` pour customer/supplier, ou si le membre staff n'a encore " +
      "aucun grant actif (cas transitoire après acceptation d'invitation " +
      'mais avant attribution du rôle).',
    nullable: true,
    example: 'accountant',
  })
  roleCode!: string | null;
}

/**
 * Réponse de `GET /v1/me/organizations`.
 *
 * Liste non paginée (un compte humain a rarement > 50 orgs — au-delà,
 * c'est probablement un compte de service ou une anomalie à
 * investiguer).
 *
 * ⚠️ Tri implicite : `joinedAt DESC`, puis `displayName ASC` (les
 *    adhésions les plus récentes en tête, alphabétique ensuite). Ce tri
 *    est appliqué par `MyOrganizationsRepository.listForUser` — pas par
 *    un paramètre client.
 */
export class ListMyOrganizationsResponseDto {
  @ApiProperty({
    description:
      'Toutes les organisations accessibles au compte authentifié ' +
      '(staff + client + fournisseur). Peut contenir plusieurs entrées ' +
      'pour la même organisation (kind différent).',
    type: [MyOrganizationItemDto],
  })
  items!: MyOrganizationItemDto[];
}
