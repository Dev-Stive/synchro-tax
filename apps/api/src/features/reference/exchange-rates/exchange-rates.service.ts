/**
 * Rôle : Règles d'application de `exchange_rates` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de reference/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/exchange-rates/exchange-rates.repository.ts
 *   - apps/api/src/features/reference/exchange-rates/exchange-rates.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : exchange_rates
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<ExchangeRatesRow | null>
 *   - list(ctx: TenantContext, query: ListExchangeRatesQuery): Promise<ExchangeRatesRow[]>
 *   - create(ctx: TenantContext, dto: CreateExchangeRatesDto): Promise<ExchangeRatesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateExchangeRatesDto): Promise<ExchangeRatesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0014_multicurrency
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  ExchangeRatesRepository,
  ExchangeRatesRow,
} from './exchange-rates.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `exchange_rates`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class ExchangeRatesService {
  constructor(private readonly repo: ExchangeRatesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<ExchangeRatesRow> {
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
