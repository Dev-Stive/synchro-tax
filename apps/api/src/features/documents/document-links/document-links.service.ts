/**
 * Rôle : Règles d'application de `document_links` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de documents/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/documents/document-links/document-links.repository.ts
 *   - apps/api/src/features/documents/document-links/document-links.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : document_links
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DocumentLinksRow | null>
 *   - list(ctx: TenantContext, query: ListDocumentLinksQuery): Promise<DocumentLinksRow[]>
 *   - create(ctx: TenantContext, dto: CreateDocumentLinksDto): Promise<DocumentLinksRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDocumentLinksDto): Promise<DocumentLinksRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0008_payments_links
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  DocumentLinksRepository,
  DocumentLinksRow,
} from './document-links.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `document_links`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DocumentLinksService {
  constructor(private readonly repo: DocumentLinksRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<DocumentLinksRow> {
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
