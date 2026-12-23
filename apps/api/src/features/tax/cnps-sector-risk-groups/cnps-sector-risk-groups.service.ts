/**
 * Service applicatif du référentiel des secteurs CNPS camerounais.
 *
 * Il vérifie la portée pays active, délègue la persistance au dépôt sous RLS
 * et convertit les lignes PostgreSQL en réponses HTTP stables.
 */
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  CnpsSectorRiskGroupResponse,
  CreateCnpsSectorRiskGroupDto,
  ListCnpsSectorRiskGroupsResponse,
  UpdateCnpsSectorRiskGroupDto,
} from './cnps-sector-risk-groups.dto';
import {
  CnpsSectorRiskGroupsRepository,
  type CnpsSectorRiskGroupRow,
} from './cnps-sector-risk-groups.repository';

/** Service du catalogue CNPS disponible dans le scope Cameroun actif. */
@Injectable()
export class CnpsSectorRiskGroupsService {
  /** @param repository Dépôt SQL du référentiel sous RLS. */
  constructor(private readonly repository: CnpsSectorRiskGroupsRepository) {}

  /**
   * Liste les secteurs du scope Cameroun sélectionné.
   *
   * @param ctx Contexte authentifié de l'opérateur.
   * @returns Collection complète des secteurs CNPS du Cameroun.
   */
  async list(ctx: RequestContext): Promise<ListCnpsSectorRiskGroupsResponse> {
    this.requireCameroonScope(ctx);
    const rows = await this.repository.list(ctx);
    return { items: rows.map((row) => this.toResponse(row)) };
  }

  /**
   * Ajoute un secteur au barème CNPS du Cameroun actif.
   *
   * @param ctx Contexte authentifié de l'opérateur.
   * @param input Données validées du nouveau secteur.
   * @returns Le secteur créé.
   */
  async create(
    ctx: RequestContext,
    input: CreateCnpsSectorRiskGroupDto,
  ): Promise<CnpsSectorRiskGroupResponse> {
    this.requireCameroonScope(ctx);
    const row = await this.repository.create(ctx, input);
    if (!row) {
      throw new InternalServerErrorException({
        type: 'https://guc.cm/errors/cnps-sector-not-created',
        title: 'Secteur CNPS non créé',
        status: 500,
        detail: 'Le secteur n’a pas été enregistré dans le pays fiscal actif.',
        code: 'tax.cnps_sector.not_created',
      });
    }
    return this.toResponse(row);
  }

  /**
   * Modifie le libellé, le groupe ou le taux AT d'un secteur.
   *
   * @param ctx Contexte authentifié de l'opérateur.
   * @param id UUID du secteur.
   * @param input Champs à mettre à jour.
   * @returns Le secteur modifié.
   * @throws NotFoundException si le secteur est absent du scope actif.
   */
  async update(
    ctx: RequestContext,
    id: string,
    input: UpdateCnpsSectorRiskGroupDto,
  ): Promise<CnpsSectorRiskGroupResponse> {
    this.requireCameroonScope(ctx);
    const row = await this.repository.update(ctx, id, input);
    if (!row) throw this.notFound();
    return this.toResponse(row);
  }

  /**
   * Supprime un secteur accessible dans le scope actif.
   *
   * @param ctx Contexte authentifié de l'opérateur.
   * @param id UUID du secteur.
   * @throws NotFoundException si le secteur est absent du scope actif.
   */
  async delete(ctx: RequestContext, id: string): Promise<void> {
    this.requireCameroonScope(ctx);
    if (!(await this.repository.delete(ctx, id))) throw this.notFound();
  }

  private requireCameroonScope(ctx: RequestContext): void {
    if (ctx.taxCountryCode !== 'CM') {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/cnps-country-scope-required',
        title: 'Périmètre fiscal CNPS requis',
        status: 400,
        detail:
          'Sélectionnez le Cameroun comme pays fiscal actif pour gérer ce référentiel.',
        code: 'tax.cnps_sector.country_scope_required',
      });
    }
  }

  private toResponse(row: CnpsSectorRiskGroupRow): CnpsSectorRiskGroupResponse {
    return {
      id: row.id,
      countryCode: row.countryCode,
      sectorCode: row.sectorCode,
      sectorLabel: row.sectorLabel,
      riskGroup: row.riskGroup,
      atRate: row.atRate,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private notFound(): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/cnps-sector-not-found',
      title: 'Secteur CNPS introuvable',
      status: 404,
      detail: 'Aucun secteur CNPS de ce pays ne correspond à cet identifiant.',
      code: 'tax.cnps_sector.not_found',
    });
  }
}
