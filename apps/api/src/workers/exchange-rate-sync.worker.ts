/**
 * Rôle : Récupère les taux publiés (fx.rates.fetch) une fois par jour, insère dans exchange_rates (append-only), signale les écarts > 5 %.
 *
 * Dépend de :
 *   - apps/api/src/integrations/fx-rates-provider/fx-rates-provider.client.ts
 *
 * Ressources DB touchées : exchange_rates
 *
 * À implémenter :
 *   - @Injectable() export class ExchangeRateSyncWorker
 *   - async process(): Promise<void>
 *
 * À respecter :
 *   - BullMQ sur Redis — idempotent : un rejeu ne produit pas deux effets.
 *   - Verrou SKIP LOCKED pour éviter les doublons en concurrence.
 *   - Logs structurés (pino), sans PII ni secret.
 *
 * Migrations d'origine : 0014_multicurrency
 */
import { Injectable } from '@nestjs/common';

/** Worker `exchange-rate-sync` — job BullMQ idempotent. */
@Injectable()
export class ExchangeRateSyncWorker {
  /**
   * Traite un job (idempotent : un rejeu ne produit pas deux effets).
   */
  async process(_job?: unknown): Promise<void> {
    // TODO: implémenter
  }
}
