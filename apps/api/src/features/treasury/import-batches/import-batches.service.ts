/**
 * Rôle : Règles d'application de `import_batches` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de treasury/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/import-batches/import-batches.repository.ts
 *   - apps/api/src/features/treasury/import-batches/import-batches.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : import_batches
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<ImportBatchesRow | null>
 *   - list(ctx: TenantContext, query: ListImportBatchesQuery): Promise<ImportBatchesRow[]>
 *   - create(ctx: TenantContext, dto: CreateImportBatchesDto): Promise<ImportBatchesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateImportBatchesDto): Promise<ImportBatchesRow>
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

import {
  ImportBatchesRepository,
  ImportBatchesRow,
} from './import-batches.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `import_batches`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class ImportBatchesService {
  constructor(private readonly repo: ImportBatchesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    organizationId: string,
    id: string,
  ): Promise<ImportBatchesRow> {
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
