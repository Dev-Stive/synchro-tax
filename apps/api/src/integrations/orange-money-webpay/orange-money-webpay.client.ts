/**
 * Rôle : Client HTTP Orange Money Web Payment — délais, reprises bornées, secret dans le coffre.
 *
 * Dépend de :
 *   - apps/api/src/integrations/orange-money-webpay/orange-money-webpay.mapper.ts
 *
 * Ressources DB touchées : integration_connections
 *
 * À implémenter :
 *   - async collect(...)
 *   - async status(...)
 *   - async verifySignature(payload, headers): boolean
 *
 * À respecter :
 *   - Aucun appel réel tant que l'accès n'est pas confirmé.
 *
 * Migrations d'origine : 0008_payments_links
 */
// orange-money-webpay.client — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: orange-money-webpay.client');
}
