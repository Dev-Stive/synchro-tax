/**
 * Rôle : Adaptateur WhatsApp Business — regroupe client, mapper, webhook.
 *
 * Dépend de :
 *   - apps/api/src/integrations/whatsapp-gateway/whatsapp-gateway.client.ts
 *   - apps/api/src/integrations/whatsapp-gateway/whatsapp-gateway.mapper.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capabilities, integration_exchanges
 *
 * À implémenter :
 *   - @Module({...}) export class Whatsapp-gatewayModule
 *
 * À respecter :
 *   - Capacités : messaging.whatsapp.send
 *   - Niveau de preuve : to_choose — Twilio / Meta direct
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
// whatsapp-gateway.module — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: whatsapp-gateway.module');
}
