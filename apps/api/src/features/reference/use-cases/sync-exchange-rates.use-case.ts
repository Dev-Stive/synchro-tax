/**
 * Rôle : Cas d'usage `sync-exchange-rates` de la feature reference. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/reference.module.ts
 *
 * Ressources DB touchées : countries, locales, currencies, exchange_rates, tax_authorities, tax_centres, identifier_schemes
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Sync-exchange-ratesInput): Promise<Sync-exchange-ratesResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry, 0014_multicurrency
 */
import { Injectable } from '@nestjs/common';

export interface SyncExchangeRatesInput {
  // TODO: champs d'entrée
}

export interface SyncExchangeRatesResult {
  // TODO: champs de sortie
}

/** Cas d'usage `sync-exchange-rates` — transaction unique, audit. */
@Injectable()
export class SyncExchangeRatesUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: SyncExchangeRatesInput,
  ): Promise<SyncExchangeRatesResult> {
    throw new Error('Not implemented: sync-exchange-rates');
  }
}
