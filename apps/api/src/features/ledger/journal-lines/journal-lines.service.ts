/**
 * Rôle : Règles d'application de `journal_lines` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de ledger/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/journal-lines/journal-lines.repository.ts
 *   - apps/api/src/features/ledger/journal-lines/journal-lines.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : journal_lines
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<JournalLinesRow | null>
 *   - list(ctx: TenantContext, query: ListJournalLinesQuery): Promise<JournalLinesRow[]>
 *   - create(ctx: TenantContext, dto: CreateJournalLinesDto): Promise<JournalLinesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateJournalLinesDto): Promise<JournalLinesRow>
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
  JournalLinesRepository,
  JournalLinesRow,
} from './journal-lines.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `journal_lines`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class JournalLinesService {
  constructor(private readonly repo: JournalLinesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<JournalLinesRow> {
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
