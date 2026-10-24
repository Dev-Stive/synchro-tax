/**
 * Rôle : Règles d'application de `tax_rule_test_cases` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de tax/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-rule-test-cases/tax-rule-test-cases.repository.ts
 *   - apps/api/src/features/tax/tax-rule-test-cases/tax-rule-test-cases.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : tax_rule_test_cases
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxRuleTestCasesRow | null>
 *   - list(ctx: TenantContext, query: ListTaxRuleTestCasesQuery): Promise<TaxRuleTestCasesRow[]>
 *   - create(ctx: TenantContext, dto: CreateTaxRuleTestCasesDto): Promise<TaxRuleTestCasesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxRuleTestCasesDto): Promise<TaxRuleTestCasesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0005_tax_reference
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  TaxRuleTestCasesRepository,
  TaxRuleTestCasesRow,
} from './tax-rule-test-cases.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `tax_rule_test_cases`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class TaxRuleTestCasesService {
  constructor(private readonly repo: TaxRuleTestCasesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<TaxRuleTestCasesRow> {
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
