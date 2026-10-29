/**
 * Rôle : Règles métier de `organizations` — lecture, mise à jour du
 * profil fiscal, branding et publication marketplace. Aucune requête
 * SQL ici : tout est délégué à `OrganizationsRepository`.
 *
 * ⚠️ **Ne contient PAS `create`** — la création est orchestrée par
 *    `CreateOrganizationUseCase` (transaction : org + fiscal_year +
 *    vérifications initiales + audit). Exposer `create` ici
 *    dupliquerait cette logique métier.
 *
 * ⚠️ **Contextes** :
 *    - `RequestContext` — pour les méthodes org-scoped (`findById`,
 *      `update`, `updateBranding`, `publishMarketplace`, `list` admin).
 *      `organizationId` est posé par `OrganizationGuard` — son absence
 *      est un bug de câblage (500).
 *    - `TenantContext` — pour les méthodes internes / publiques
 *      (`findByIdSystem`, `findBySlug`) appelées par les use-cases
 *      (`PreviewInvitationUseCase`, `AcceptInvitationUseCase`) et par
 *      la marketplace publique.
 *
 * ⚠️ **404 vs 400 vs 409** :
 *    - 404 → row absente (org inconnue, org fermée, ou hors périmètre RLS)
 *    - 400 → règle métier violée avant l'UPDATE (ex. publier une org
 *      sans slug, retirer le slug d'une org publiée)
 *    - 409 → conflit DB (slug déjà pris → 23505, mappé par le filtre
 *      global)
 *
 * ⚠️ **`toResponse`** — mapping exhaustif de `OrganizationsRow` vers
 *    `OrganizationResponse` avec conversion des `Date` en ISO strings.
 *    Aucune colonne sensible n'est omise : `rowVersion` est exposé pour
 *    le debugging côté frontend.
 *
 * Dépend de :
 *   - `./organizations.repository.ts`
 *   - `./organizations.dto.ts`
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (`RequestContext`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext`)
 *
 * Ressources DB touchées : `organizations` (via repo).
 *
 * Migrations d'origine : `0003_organizations_access`,
 *   `0024_organization_marketplace`
 */

import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ListOrganizationsQuery,
  ListOrganizationsResponseDto,
  OrganizationResponse,
  PublishOrganizationDto,
  SoftCloseOrganizationDto,
  UpdateOrganizationBrandingDto,
  UpdateOrganizationDto,
} from './organizations.dto';
import {
  OrganizationsRepository,
  type OrganizationsRow,
} from './organizations.repository';

@Injectable()
export class OrganizationsService {
  private readonly logger = new Logger(OrganizationsService.name);

  constructor(private readonly repo: OrganizationsRepository) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne une organisation par ID (RLS normale). Utilisé par
   * `GET /v1/organizations/:organizationId` (membre staff avec
   * `organization.read`).
   *
   * @throws NotFoundException (404) si introuvable, fermée ou hors
   *         périmètre RLS
   */
  async findById(
    ctx: RequestContext,
    id: string,
  ): Promise<OrganizationResponse> {
    this.requireOrgId(ctx);
    const row = await this.repo.findById(ctx, id);
    if (!row) throw this.notFound();
    return this.toResponse(row);
  }

  /**
   * Retourne une organisation par ID **en contournant la RLS** — utilisé
   * par les use-cases publics (`PreviewInvitationUseCase`,
   * `AcceptInvitationUseCase`) pour lire l'org émettrice même non
   * publiée.
   *
   * ⚠️ **Usage interne uniquement.** Ne JAMAIS exposer au contrôleur
   *    HTTP : l'appel passe par un use-case orchestré qui valide le
   *    contexte (jeton d'invitation).
   */
  async findByIdSystem(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationResponse> {
    const row = await this.repo.findByIdSystem(ctx, id);
    if (!row) throw this.notFound();
    return this.toResponse(row);
  }

  /**
   * Retourne une organisation par slug. Utilisé par :
   *   - la marketplace publique (`GET /v1/marketplace/organizations/:slug`)
   *   - `LoginByOrgUseCase` / `RegisterForOrgUseCase` (résolution du slug)
   *
   * RLS : la policy `organizations_public_read` autorise la lecture si
   * l'org est publiée. Un slug d'org non publiée → `null` → 404.
   *
   * @throws NotFoundException (404) si le slug est inconnu ou l'org
   *         n'est pas publiée
   */
  async findBySlug(
    ctx: TenantContext,
    slug: string,
  ): Promise<OrganizationResponse> {
    const row = await this.repo.findBySlug(ctx, slug);
    if (!row) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Organisation introuvable',
        status: 404,
        detail: 'Aucune organisation publiée ne correspond à ce slug.',
        code: 'marketplace.organization_not_found',
      });
    }
    return this.toResponse(row);
  }

  /**
   * Liste paginée avec filtres admin (`platform.manage_users`).
   *
   * Ne nécessite pas de contexte org — un admin plateforme voit toutes
   * les orgs. Le contrôleur appelant DOIT avoir
   * `@UseGuards(PlatformRoleGuard)`.
   */
  async list(
    ctx: RequestContext,
    query: ListOrganizationsQuery,
  ): Promise<ListOrganizationsResponseDto> {
    const { rows, nextCursor } = await this.repo.list(ctx, query);
    return {
      items: rows.map((r) => this.toResponse(r)),
      nextCursor,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE — profil fiscal
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Patch partiel du profil fiscal (whitelist stricte côté repo).
   *
   * @throws NotFoundException (404) si l'org est introuvable ou fermée
   */
  async update(
    ctx: RequestContext,
    id: string,
    dto: UpdateOrganizationDto,
  ): Promise<OrganizationResponse> {
    this.requireOrgId(ctx);
    const row = await this.repo.update(ctx, id, dto);
    if (!row) throw this.notFound('fermée ou introuvable');
    this.logger.log(
      `Organisation mise à jour (id=${id}, org=${ctx.organizationId})`,
    );
    return this.toResponse(row);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE — branding
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Patch partiel du branding (logo, cover, thème, hero de connexion).
   *
   * ⚠️ **Fail-fast** : `slug = null` interdit si l'org est publiée
   *    (CHECK DB `organizations_public_needs_slug`). Le check applicatif
   *    évite un message PG cryptique → 400 explicite.
   *
   * @throws NotFoundException (404) si l'org est introuvable/fermée
   * @throws BadRequestException (400) si `slug = null` sur org publiée
   * @throws ConflictException (409) si le slug fourni est déjà pris
   *         (SQLSTATE 23505 mappé par le filtre global)
   */
  async updateBranding(
    ctx: RequestContext,
    id: string,
    dto: UpdateOrganizationBrandingDto,
  ): Promise<OrganizationResponse> {
    this.requireOrgId(ctx);

    // Fail-fast : retirer le slug d'une org publiée → 400 explicite
    // plutôt qu'un 500 CHECK DB.
    if (dto.slug === null) {
      const existing = await this.repo.findById(ctx, id);
      if (!existing) throw this.notFound();
      if (existing.isMarketplacePublic) {
        throw new BadRequestException({
          type: 'https://guc.cm/errors/bad-request',
          title: 'Slug requis pour organisation publiée',
          status: 400,
          detail:
            'Retirer le slug d’une organisation publiée est interdit. ' +
            'Dépublier d’abord via POST /publish.',
          code: 'organizations.slug_required_for_published',
        });
      }
    }

    const row = await this.repo.updateBranding(ctx, id, dto);
    if (!row) throw this.notFound('fermée ou introuvable');
    this.logger.log(
      `Branding mis à jour (id=${id}, org=${ctx.organizationId})`,
    );
    return this.toResponse(row);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE — publication marketplace
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Bascule la publication marketplace. Le trigger
   * `organizations_marketplace_publish_guard` gère automatiquement
   * `marketplace_published_at`.
   *
   * ⚠️ **Fail-fast** : publier une org sans slug est impossible
   *    (CHECK DB `organizations_public_needs_slug`). Check applicatif
   *    pour message clair.
   *
   * @throws NotFoundException (404) si l'org est introuvable/fermée
   * @throws BadRequestException (400) si `publish = true` et l'org
   *         n'a pas de slug
   */
  async publishMarketplace(
    ctx: RequestContext,
    id: string,
    dto: PublishOrganizationDto,
  ): Promise<OrganizationResponse> {
    this.requireOrgId(ctx);

    // Fail-fast : publier une org sans slug → 400 explicite
    if (dto.publish) {
      const existing = await this.repo.findById(ctx, id);
      if (!existing) throw this.notFound();
      if (existing.slug === null) {
        throw new BadRequestException({
          type: 'https://guc.cm/errors/bad-request',
          title: 'Slug requis pour publication',
          status: 400,
          detail:
            'Définir un slug via PATCH /branding avant de publier ' +
            'sur la marketplace.',
          code: 'organizations.slug_required_for_publish',
        });
      }
    }

    const row = await this.repo.setMarketplacePublished(ctx, id, dto);
    if (!row) throw this.notFound('fermée ou introuvable');
    this.logger.log(
      `Marketplace ${dto.publish ? 'publiée' : 'dépubliée'} (id=${id}, org=${ctx.organizationId})`,
    );
    return this.toResponse(row);
  }

  // ── Ajouter dans la section ÉCRITURE :
  /**
   * Ferme logiquement une organisation (soft-delete) avec motif.
   *
   * Délègue l'UPDATE au repo (trigger DB gère la cascade). Le motif est
   * **journalisé via le logger** ET **persisté** dans `organizations.closed_reason`.
   *
   * ⚠️ **Immuabilité post-clôture** : une fois fermée, l'org est
   *    inaccessible (RLS filtre `closed_at IS NULL`). Aucune opération
   *    de réouverture n'est supportée.
   *
   * @throws InternalServerErrorException (500) si `organizationId` ou
   *         `userId` absent (bug de câblage)
   * @throws NotFoundException (404) si l'org est introuvable ou déjà fermée
   */
  async softClose(
    ctx: RequestContext,
    id: string,
    dto: SoftCloseOrganizationDto,
  ): Promise<OrganizationResponse> {
    this.requireOrgId(ctx);
    if (!ctx.userId) {
      throw new InternalServerErrorException(
        'OrganizationsService : userId manquant (SessionGuard ?)',
      );
    }

    const row = await this.repo.softClose(
      ctx,
      id,
      ctx.userId,
      dto.reason ?? null,
    );
    if (!row) throw this.notFound('déjà fermée ou introuvable');

    this.logger.log(
      `Organisation fermée (id=${id}, org=${ctx.organizationId}, ` +
        `by=${ctx.userId}, reason=${dto.reason ?? 'non renseigné'})`,
    );
    return this.toResponse(row);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Garde défensive : `organizationId` doit être posé par
   * `OrganizationGuard` avant d'atteindre le service. Son absence est
   * un bug de câblage (route sans `OrganizationGuard`) → 500.
   *
   * @throws InternalServerErrorException
   */
  private requireOrgId(ctx: RequestContext): string {
    if (!ctx.organizationId) {
      throw new InternalServerErrorException(
        'OrganizationsService : organizationId manquant. ' +
          'Le contrôleur doit être protégé par @UseGuards(OrganizationGuard).',
      );
    }
    return ctx.organizationId;
  }

  /**
   * Fabrique une `NotFoundException` uniforme pour les 404 d'org.
   */
  private notFound(reason = 'introuvable'): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/not-found',
      title: 'Organisation introuvable',
      status: 404,
      detail: `Aucune organisation ne correspond à cet identifiant (${reason}).`,
      code: 'organizations.not_found',
    });
  }

  /**
   * Mapping exhaustif `OrganizationsRow → OrganizationResponse`. Toutes
   * les dates deviennent des ISO strings. `rowVersion` conservé pour
   * le debugging concurrent côté frontend.
   */
  private toResponse(row: OrganizationsRow): OrganizationResponse {
    return {
      id: row.id,
      kind: row.kind,
      legalName: row.legalName,
      tradeName: row.tradeName,
      sector: row.sector,
      countryCode: row.countryCode,
      region: row.region,
      city: row.city,
      address: row.address,
      baseCurrency: row.baseCurrency,
      verificationStatus: row.verificationStatus,
      verifiedAt: row.verifiedAt?.toISOString() ?? null,
      requireDeclarationReview: row.requireDeclarationReview,
      createdBy: row.createdBy,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      closedAt: row.closedAt?.toISOString() ?? null,
      closedBy: row.closedBy,
      closedReason: row.closedReason,
      taxAuthorityId: row.taxAuthorityId,
      taxCentreId: row.taxCentreId,
      fiscalYearStartMonth: row.fiscalYearStartMonth,
      accountPlanId: row.accountPlanId,
      rowVersion: row.rowVersion,
      slug: row.slug,
      logoUrl: row.logoUrl,
      coverUrl: row.coverUrl,
      websiteUrl: row.websiteUrl,
      contactEmail: row.contactEmail,
      contactPhone: row.contactPhone,
      shortDescription: row.shortDescription,
      longDescription: row.longDescription,
      loginHeroText: row.loginHeroText,
      loginBackgroundUrl: row.loginBackgroundUrl,
      theme: row.theme,
      isMarketplacePublic: row.isMarketplacePublic,
      isFeatured: row.isFeatured,
      sortOrder: row.sortOrder,
      marketplacePublishedAt: row.marketplacePublishedAt?.toISOString() ?? null,
    };
  }
}
