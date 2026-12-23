/**
 * Service de lecture du registre des calculateurs fiscaux.
 *
 * Les libellés et paramètres sont projetés depuis le catalogue persistant;
 * la localisation des textes d’interface est laissée au frontend.
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  ListTaxCalculatorsQuery,
  ListTaxCalculatorsResponse,
  TaxCalculatorCatalogResponse,
} from './calculators.dto';
import {
  TaxCalculatorsRepository,
  type TaxCalculatorCatalogRow,
} from './calculators.repository';

/** Service applicatif du catalogue en lecture seule des calculateurs. */
@Injectable()
export class TaxCalculatorsService {
  /** @param repository Dépôt SQL du registre des calculateurs. */
  constructor(private readonly repository: TaxCalculatorsRepository) {}

  /**
   * Retourne les calculateurs, éventuellement filtrés par type ou recherche.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param query Filtres validés par Zod.
   * @returns Catalogue et total après filtres.
   */
  async list(
    ctx: RequestContext,
    query: ListTaxCalculatorsQuery,
  ): Promise<ListTaxCalculatorsResponse> {
    const page = await this.repository.list(ctx, query);
    return {
      items: page.rows.map((row) => this.toResponse(row)),
      total: page.total,
      nextCursor: page.nextCursor,
    };
  }

  /**
   * Recherche un calculateur par code stable.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param code Code provenant du segment de route.
   * @returns Métadonnées complètes du calculateur.
   * @throws NotFoundException si le code n'existe pas dans le registre.
   */
  async findByCode(
    ctx: RequestContext,
    code: string,
  ): Promise<TaxCalculatorCatalogResponse> {
    const row = await this.repository.findByCode(ctx, code);
    if (!row) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/tax-calculator-not-found',
        title: 'Calculateur fiscal introuvable',
        status: 404,
        detail: 'Aucun calculateur fiscal ne correspond à ce code.',
        code: 'tax_calculators.not_found',
      });
    }
    return this.toResponse(row);
  }

  private toResponse(
    row: TaxCalculatorCatalogRow,
  ): TaxCalculatorCatalogResponse {
    return {
      code: row.code,
      name: row.name,
      description: row.description,
      kind: row.kind,
      config: row.config,
      rulesCount: row.rulesCount,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
