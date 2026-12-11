/**
 * Rôle : Règles d'application de `import_rows` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de treasury/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/import-rows/import-rows.repository.ts
 *   - apps/api/src/features/treasury/import-rows/import-rows.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : import_rows
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<ImportRowsRow | null>
 *   - list(ctx: TenantContext, query: ListImportRowsQuery): Promise<ImportRowsRow[]>
 *   - create(ctx: TenantContext, dto: CreateImportRowsDto): Promise<ImportRowsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateImportRowsDto): Promise<ImportRowsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import { ImportRowsRepository, ImportRowsRow } from './import-rows.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `import_rows`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class ImportRowsService {
  constructor(private readonly repo: ImportRowsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    organizationId: string,
    id: string,
  ): Promise<ImportRowsRow> {
    const row = await this.repo.findById(ctx, organizationId, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** Liste paginée. */
  list(ctx: TenantContext, organizationId: string, limit?: number) {
    return this.repo.list(ctx, organizationId, limit);
  }

  // TODO: create/update/delete si exposés
}
