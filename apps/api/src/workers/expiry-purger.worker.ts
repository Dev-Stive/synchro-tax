/**
 * Rôle : Purge (suppression physique) : user_sessions expirées, verification_challenges consommés +7j, api_idempotency_keys expirées, oauth_authorization_codes expirés, webhook_deliveries delivered +30j.
 *
 * Dépend de :
 *   - apps/api/src/database/tenant-context.ts
 *
 * Ressources DB touchées : user_sessions, verification_challenges, api_idempotency_keys, oauth_authorization_codes, webhook_deliveries
 *
 * À implémenter :
 *   - @Injectable() export class ExpiryPurgerWorker
 *   - async process(): Promise<void>
 *
 * À respecter :
 *   - BullMQ sur Redis — idempotent : un rejeu ne produit pas deux effets.
 *   - Verrou SKIP LOCKED pour éviter les doublons en concurrence.
 *   - Logs structurés (pino), sans PII ni secret.
 *
 * Migrations d'origine : 0002_identity, 0009_platform, 0020_app_platform
 */
import { Injectable } from '@nestjs/common';

/** Worker `expiry-purger` — job BullMQ idempotent. */
@Injectable()
export class ExpiryPurgerWorker {
  /**
   * Traite un job (idempotent : un rejeu ne produit pas deux effets).
   */
  async process(_job?: unknown): Promise<void> {
    // TODO: implémenter
  }
}
