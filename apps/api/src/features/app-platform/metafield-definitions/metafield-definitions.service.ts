/**
 * Rôle : Règles d'application de `metafield_definitions` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de app-platform/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/app-platform/metafield-definitions/metafield-definitions.repository.ts
 *   - apps/api/src/features/app-platform/metafield-definitions/metafield-definitions.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : metafield_definitions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<MetafieldDefinitionsRow | null>
 *   - list(ctx: TenantContext, query: ListMetafieldDefinitionsQuery): Promise<MetafieldDefinitionsRow[]>
 *   - create(ctx: TenantContext, dto: CreateMetafieldDefinitionsDto): Promise<MetafieldDefinitionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateMetafieldDefinitionsDto): Promise<MetafieldDefinitionsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0020_app_platform
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  MetafieldDefinitionsRepository,
  MetafieldDefinitionsRow,
} from './metafield-definitions.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `metafield_definitions`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class MetafieldDefinitionsService {
  constructor(private readonly repo: MetafieldDefinitionsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<MetafieldDefinitionsRow> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** Liste paginée. */
  list(ctx: TenantContext, limit?: number) {
    return this.repo.list(ctx, limit);
  }

  // TODO: create/update/delete si exposés
}
