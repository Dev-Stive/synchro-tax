/**
 * Rôle : Client HTTP MTN Mobile Money Collections — délais, reprises bornées, secret dans le coffre.
 *
 * Dépend de :
 *   - apps/api/src/integrations/mtn-momo-cm/mtn-momo-cm.mapper.ts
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
// mtn-momo-cm.client — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: mtn-momo-cm.client');
}
