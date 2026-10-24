/**
 * Rôle : Règles d'application de `document_sequences` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de accounting/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/document-sequences/document-sequences.repository.ts
 *   - apps/api/src/features/accounting/document-sequences/document-sequences.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : document_sequences
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DocumentSequencesRow | null>
 *   - list(ctx: TenantContext, query: ListDocumentSequencesQuery): Promise<DocumentSequencesRow[]>
 *   - create(ctx: TenantContext, dto: CreateDocumentSequencesDto): Promise<DocumentSequencesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDocumentSequencesDto): Promise<DocumentSequencesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0001_foundation
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  DocumentSequencesRepository,
  DocumentSequencesRow,
} from './document-sequences.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `document_sequences`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DocumentSequencesService {
  constructor(private readonly repo: DocumentSequencesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<DocumentSequencesRow> {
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
