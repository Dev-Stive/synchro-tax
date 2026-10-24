/**
 * Rôle : Client HTTP Taux de change — délais, reprises bornées, secret dans le coffre.
 *
 * Dépend de :
 *   - apps/api/src/integrations/fx-rates-provider/fx-rates-provider.mapper.ts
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
// fx-rates-provider.client — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: fx-rates-provider.client');
}
