/**
 * Rôle : Adaptateur Orange Money Web Payment — regroupe client, mapper, webhook.
 *
 * Dépend de :
 *   - apps/api/src/integrations/orange-money-webpay/orange-money-webpay.client.ts
 *   - apps/api/src/integrations/orange-money-webpay/orange-money-webpay.mapper.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capabilities, integration_exchanges
 *
 * À implémenter :
 *   - @Module({...}) export class Orange-money-webpayModule
 *
 * À respecter :
 *   - Capacités : payment.collect, payment.status
 *   - Niveau de preuve : access_on_request — compte marchand requis
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
// orange-money-webpay.module — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: orange-money-webpay.module');
}
