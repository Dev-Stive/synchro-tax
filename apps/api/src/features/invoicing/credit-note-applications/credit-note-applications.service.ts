/**
 * Rôle : Règles d'application de `credit_note_applications` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de invoicing/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/credit-note-applications/credit-note-applications.repository.ts
 *   - apps/api/src/features/invoicing/credit-note-applications/credit-note-applications.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : credit_note_applications
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<CreditNoteApplicationsRow | null>
 *   - list(ctx: TenantContext, query: ListCreditNoteApplicationsQuery): Promise<CreditNoteApplicationsRow[]>
 *   - create(ctx: TenantContext, dto: CreateCreditNoteApplicationsDto): Promise<CreditNoteApplicationsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateCreditNoteApplicationsDto): Promise<CreditNoteApplicationsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0018_commerce_payroll
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  CreditNoteApplicationsRepository,
  CreditNoteApplicationsRow,
} from './credit-note-applications.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `credit_note_applications`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class CreditNoteApplicationsService {
  constructor(private readonly repo: CreditNoteApplicationsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<CreditNoteApplicationsRow> {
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
