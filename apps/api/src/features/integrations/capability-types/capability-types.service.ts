/**
 * Rôle : service de lecture HTTP-facing du catalogue global des capacités.
 *
 * Ce référentiel est immuable via l'API : la base autorise les écritures
 * uniquement lors des migrations et des seeds. Le service fournit le mapping
 * explicite de la projection SQL vers les DTOs et transforme une recherche
 * par code absente en 404. Il n'y a pas de UseCase : aucune orchestration,
 * mutation ou coordination inter-ressources n'est nécessaire.
 *
 * L'accès administrateur est appliqué au contrôleur par
 * `PlatformRoleGuard` et `platform.manage_integrations`.
 *
 * Dépend de `CapabilityTypesRepository` et des contrats du DTO.
 * Ressources DB touchées indirectement : `integration_capability_types`.
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  CapabilityTypeResponse,
  ListCapabilityTypesQuery,
  ListCapabilityTypesResponseDto,
} from './capability-types.dto';
import {
  CapabilityTypesRepository,
  type CapabilityTypeRow,
} from './capability-types.repository';

/** Service applicatif du référentiel administrateur des capacités. */
@Injectable()
export class CapabilityTypesService {
  /**
   * @param repository Dépôt en lecture seule du catalogue global.
   */
  constructor(private readonly repository: CapabilityTypesRepository) {}

  /**
   * Retourne le type de capacité portant le code demandé.
   *
   * @param ctx Contexte authentifié de l'administrateur.
   * @param code Clé primaire textuelle, par exemple `payment.collect`.
   * @returns Projection API complète du type.
   * @throws NotFoundException si le code n'existe pas dans le référentiel.
   */
  async findByCode(
    ctx: RequestContext,
    code: string,
  ): Promise<CapabilityTypeResponse> {
    const row = await this.repository.findByCode(ctx, code);
    if (!row) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Type de capacité introuvable',
        status: 404,
        detail: `Aucun type de capacité ne correspond au code "${code}".`,
        code: 'integrations.capability_type_not_found',
      });
    }
    return this.toResponse(row);
  }

  /**
   * Retourne une page du catalogue, triée par code croissant.
   *
   * @param ctx Contexte authentifié de l'administrateur.
   * @param query Filtres catégorie/recherche et pagination validés.
   * @returns Page `{ items, nextCursor }`; une liste vide est valide.
   */
  async list(
    ctx: RequestContext,
    query: ListCapabilityTypesQuery,
  ): Promise<ListCapabilityTypesResponseDto> {
    const result = await this.repository.list(ctx, query);
    return {
      items: result.rows.map((row) => this.toResponse(row)),
      nextCursor: result.nextCursor,
    };
  }

  /**
   * Convertit explicitement les colonnes SQL en contrat API.
   *
   * Le mapping champ par champ garantit qu'une évolution de la projection
   * publique ne publie pas silencieusement une nouvelle colonne de la table.
   *
   * @param row Ligne typée du dépôt.
   * @returns DTO sans dépendance au schéma physique ou à des colonnes futures.
   */
  private toResponse(row: CapabilityTypeRow): CapabilityTypeResponse {
    return {
      code: row.code,
      category: row.category,
      description: row.description,
    };
  }
}
