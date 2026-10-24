/**
 * Rôle : Règles d'application de `documents` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de documents/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/documents/documents/documents.repository.ts
 *   - apps/api/src/features/documents/documents/documents.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : documents
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DocumentsRow | null>
 *   - list(ctx: TenantContext, query: ListDocumentsQuery): Promise<DocumentsRow[]>
 *   - create(ctx: TenantContext, dto: CreateDocumentsDto): Promise<DocumentsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDocumentsDto): Promise<DocumentsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0004_accounting
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import { DocumentsRepository, DocumentsRow } from './documents.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `documents`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DocumentsService {
  constructor(private readonly repo: DocumentsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<DocumentsRow> {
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
