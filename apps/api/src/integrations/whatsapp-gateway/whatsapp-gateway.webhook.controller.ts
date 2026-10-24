/**
 * Rôle : Webhook entrant WhatsApp Business — vérifie signature, enregistre, répond vite.
 *
 * Dépend de :
 *   - apps/api/src/integrations/whatsapp-gateway/whatsapp-gateway.mapper.ts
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
// whatsapp-gateway.webhook.controller — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: whatsapp-gateway.webhook.controller');
}
