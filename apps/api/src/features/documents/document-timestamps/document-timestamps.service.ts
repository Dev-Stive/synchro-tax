/**
 * Rôle : Règles d'application de `document_timestamps` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de documents/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/documents/document-timestamps/document-timestamps.repository.ts
 *   - apps/api/src/features/documents/document-timestamps/document-timestamps.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : document_timestamps
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DocumentTimestampsRow | null>
 *   - list(ctx: TenantContext, query: ListDocumentTimestampsQuery): Promise<DocumentTimestampsRow[]>
 *   - create(ctx: TenantContext, dto: CreateDocumentTimestampsDto): Promise<DocumentTimestampsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDocumentTimestampsDto): Promise<DocumentTimestampsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0016_declarations_advanced
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  DocumentTimestampsRepository,
  DocumentTimestampsRow,
} from './document-timestamps.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `document_timestamps`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DocumentTimestampsService {
  constructor(private readonly repo: DocumentTimestampsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<DocumentTimestampsRow> {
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
