/**
 * Rôle : Webhook entrant Taux de change — vérifie signature, enregistre, répond vite.
 *
 * Dépend de :
 *   - apps/api/src/integrations/fx-rates-provider/fx-rates-provider.mapper.ts
 *
 * Ressources DB touchées : integration_inbound_events, payment_events
 *
 * À implémenter :
 *   - @Post() handle(req: Request)
 *   - verifySignature(...)
 *
 * À respecter :
 *   - Idempotence par provider_event_id (UNIQUE en base).
 *
 * Migrations d'origine : 0008_payments_links, 0015_integration_routing
 */
// fx-rates-provider.webhook.controller — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: fx-rates-provider.webhook.controller');
}
