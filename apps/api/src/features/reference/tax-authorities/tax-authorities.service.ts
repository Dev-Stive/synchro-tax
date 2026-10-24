/**
 * Rôle : Règles d'application de `tax_authorities` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de reference/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/tax-authorities/tax-authorities.repository.ts
 *   - apps/api/src/features/reference/tax-authorities/tax-authorities.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : tax_authorities
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxAuthoritiesRow | null>
 *   - list(ctx: TenantContext, query: ListTaxAuthoritiesQuery): Promise<TaxAuthoritiesRow[]>
 *   - create(ctx: TenantContext, dto: CreateTaxAuthoritiesDto): Promise<TaxAuthoritiesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxAuthoritiesDto): Promise<TaxAuthoritiesRow>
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

import {
  TaxAuthoritiesRepository,
  TaxAuthoritiesRow,
} from './tax-authorities.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `tax_authorities`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class TaxAuthoritiesService {
  constructor(private readonly repo: TaxAuthoritiesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<TaxAuthoritiesRow> {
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
