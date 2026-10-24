/**
 * Rôle : Adaptateur Passerelle SMS — regroupe client, mapper, webhook.
 *
 * Dépend de :
 *   - apps/api/src/integrations/sms-gateway/sms-gateway.client.ts
 *   - apps/api/src/integrations/sms-gateway/sms-gateway.mapper.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capabilities, integration_exchanges
 *
 * À implémenter :
 *   - @Module({...}) export class Sms-gatewayModule
 *
 * À respecter :
 *   - Capacités : messaging.sms.send
 *   - Niveau de preuve : vendor_advertised — à confirmer
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
// sms-gateway.module — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: sms-gateway.module');
}
