/**
 * Rôle : Règles d'application de `journals` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de ledger/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/journals/journals.repository.ts
 *   - apps/api/src/features/ledger/journals/journals.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : journals
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<JournalsRow | null>
 *   - list(ctx: TenantContext, query: ListJournalsQuery): Promise<JournalsRow[]>
 *   - create(ctx: TenantContext, dto: CreateJournalsDto): Promise<JournalsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateJournalsDto): Promise<JournalsRow>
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

import { JournalsRepository, JournalsRow } from './journals.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `journals`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class JournalsService {
  constructor(private readonly repo: JournalsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<JournalsRow> {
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
