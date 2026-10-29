/**
 * Rôle : Règles métier de `fiscal_years` — création et clôture.
 * **Aucune méthode `update`** : un exercice fiscal est immuable une
 * fois créé (correction → écriture comptable tracée, pas une
 * modification de la ligne).
 *
 * ⚠️ **Chevauchement de périodes** : la contrainte EXCLUDE gist
 *    `fiscal_years_no_overlap` rejette les chevauchements (SQLSTATE
 *    23P01). Le service pré-vérifie via `repo.findOverlapping` pour un
 *    message d'erreur clair → 409. En cas de race condition, la
 *    contrainte DB rattrape et le filtre global mappe en 409.
 *
 * ⚠️ **Clôture** : `closed` est **terminal** — pas de réouverture. Un
 *    `close()` sur un exercice déjà clôturé retourne null (→ 404 pour
 *    ne pas révéler l'état).
 *
 * Dépend de :
 *   - `./fiscal-years.repository.ts`
 *   - `./fiscal-years.dto.ts`
 *
 * Migrations d'origine : `0013_cemac_multicountry`
 */

import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  CloseFiscalYearDto,
  CreateFiscalYearDto,
  FiscalYearResponse,
  ListFiscalYearsQuery,
  ListFiscalYearsResponseDto,
} from './fiscal-years.dto';
import {
  FiscalYearsRepository,
  type FiscalYearsRow,
} from './fiscal-years.repository';

@Injectable()
export class FiscalYearsService {
  private readonly logger = new Logger(FiscalYearsService.name);

  constructor(private readonly repo: FiscalYearsRepository) {}

  /**
   * Liste paginée des exercices de l'organisation courante.
   */
  async list(
    ctx: RequestContext,
    query: ListFiscalYearsQuery,
  ): Promise<ListFiscalYearsResponseDto> {
    const orgId = this.requireOrgId(ctx);
    const { rows, nextCursor } = await this.repo.listByOrganization(
      ctx,
      orgId,
      query,
    );
    return {
      items: rows.map((r) => this.toResponse(r)),
      nextCursor,
    };
  }

  /**
   * Crée un exercice fiscal `open`.
   *
   * Pré-vérifie le chevauchement pour un message clair — la contrainte
   * EXCLUDE rattrape les races au niveau DB.
   *
   * @throws ConflictException (409) si la période chevauche un exercice
   *         existant pour cette organisation
   */
  async create(
    ctx: RequestContext,
    dto: CreateFiscalYearDto,
  ): Promise<FiscalYearResponse> {
    const orgId = this.requireOrgId(ctx);

    // Pré-check chevauchement (message clair)
    const overlapping = await this.repo.findOverlapping(
      ctx,
      orgId,
      dto.period.from,
      dto.period.to,
    );
    if (overlapping) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/conflict',
        title: 'Chevauchement d’exercices',
        status: 409,
        detail:
          `La période ${dto.period.from} → ${dto.period.to} chevauche ` +
          `l’exercice existant « ${overlapping.label} » ` +
          `(${overlapping.period.from} → ${overlapping.period.to}).`,
        code: 'fiscal_years.overlap',
      });
    }

    const row = await this.repo.create(ctx, {
      organizationId: orgId,
      label: dto.label,
      from: dto.period.from,
      to: dto.period.to,
    });
    this.logger.log(
      `Exercice créé (id=${row.id}, label=${dto.label}, org=${orgId})`,
    );
    return this.toResponse(row);
  }

  /**
   * Clôture un exercice fiscal. La clôture est **terminale** — pas de
   * réouverture. `closed_at` et `closed_by` sont posés ensemble.
   *
   * @throws NotFoundException (404) si introuvable ou déjà clôturé
   */
  async close(
    ctx: RequestContext,
    id: string,
    _dto: CloseFiscalYearDto,
  ): Promise<FiscalYearResponse> {
    this.requireOrgId(ctx);
    if (!ctx.userId) {
      throw new InternalServerErrorException(
        'FiscalYearsService : userId manquant (SessionGuard ?)',
      );
    }
    const row = await this.repo.close(ctx, id, ctx.userId);
    if (!row) throw this.notFound('déjà clôturé ou introuvable');
    this.logger.log(
      `Exercice clôturé (id=${id}, org=${ctx.organizationId}, by=${ctx.userId})`,
    );
    return this.toResponse(row);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  private requireOrgId(ctx: RequestContext): string {
    if (!ctx.organizationId) {
      throw new InternalServerErrorException(
        'FiscalYearsService : organizationId manquant. ' +
          'Le contrôleur doit être protégé par @UseGuards(OrganizationGuard).',
      );
    }
    return ctx.organizationId;
  }

  private notFound(reason = 'introuvable'): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/not-found',
      title: 'Exercice fiscal introuvable',
      status: 404,
      detail: `Aucun exercice ne correspond à cet ID (${reason}).`,
      code: 'fiscal_years.not_found',
    });
  }

  private toResponse(row: FiscalYearsRow): FiscalYearResponse {
    return {
      id: row.id,
      organizationId: row.organizationId,
      label: row.label,
      period: row.period,
      status: row.status,
      closedAt: row.closedAt?.toISOString() ?? null,
      closedBy: row.closedBy,
    };
  }
}
