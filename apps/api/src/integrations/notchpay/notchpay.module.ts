/**
 * Rôle : Adaptateur Notch Pay — regroupe client, mapper, webhook.
 *
 * Dépend de :
 *   - apps/api/src/integrations/notchpay/notchpay.client.ts
 *   - apps/api/src/integrations/notchpay/notchpay.mapper.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capabilities, integration_exchanges
 *
 * À implémenter :
 *   - @Module({...}) export class NotchpayModule
 *
 * À respecter :
 *   - Capacités : payment.collect, payment.status, payment.disburse
 *   - Niveau de preuve : public_documented — contrat marchand requis
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
// notchpay.module — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: notchpay.module');
}
