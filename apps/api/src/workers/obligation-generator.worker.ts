/**
 * Rôle : Génère organization_obligations à venir depuis tax_rules. Idempotent : ne crée pas de doublon (UNIQUE organization_id, obligation_type_id, period_*).
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax.module.ts
 *
 * Ressources DB touchées : organization_obligations, tax_rules
 *
 * À implémenter :
 *   - @Injectable() export class ObligationGeneratorWorker
 *   - async process(): Promise<void>
 *
 * À respecter :
 *   - BullMQ sur Redis — idempotent : un rejeu ne produit pas deux effets.
 *   - Verrou SKIP LOCKED pour éviter les doublons en concurrence.
 *   - Logs structurés (pino), sans PII ni secret.
 *
 * Migrations d'origine : 0005_tax_reference, 0007_tax_declarations
 */
import { Injectable } from '@nestjs/common';

/** Worker `obligation-generator` — job BullMQ idempotent. */
@Injectable()
export class ObligationGeneratorWorker {
  /**
   * Traite un job (idempotent : un rejeu ne produit pas deux effets).
   */
  async process(_job?: unknown): Promise<void> {
    // TODO: implémenter
  }
}
