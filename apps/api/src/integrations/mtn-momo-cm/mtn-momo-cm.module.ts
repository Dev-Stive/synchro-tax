/**
 * Rôle : Adaptateur MTN Mobile Money Collections — regroupe client, mapper, webhook.
 *
 * Dépend de :
 *   - apps/api/src/integrations/mtn-momo-cm/mtn-momo-cm.client.ts
 *   - apps/api/src/integrations/mtn-momo-cm/mtn-momo-cm.mapper.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capabilities, integration_exchanges
 *
 * À implémenter :
 *   - @Module({...}) export class Mtn-momo-cmModule
 *
 * À respecter :
 *   - Capacités : payment.collect, payment.status, payment.refund
 *   - Niveau de preuve : access_on_request — contrat marchand requis
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
// mtn-momo-cm.module — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: mtn-momo-cm.module');
}
