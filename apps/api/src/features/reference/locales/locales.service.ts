/**
 * Rôle : Règles d'application de `locales` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de reference/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/locales/locales.repository.ts
 *   - apps/api/src/features/reference/locales/locales.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : locales
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<LocalesRow | null>
 *   - list(ctx: TenantContext, query: ListLocalesQuery): Promise<LocalesRow[]>
 *   - create(ctx: TenantContext, dto: CreateLocalesDto): Promise<LocalesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateLocalesDto): Promise<LocalesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import { LocalesRepository, LocalesRow } from './locales.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `locales`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class LocalesService {
  constructor(private readonly repo: LocalesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<LocalesRow> {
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
