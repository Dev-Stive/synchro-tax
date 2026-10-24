/**
 * Rôle : Interface commune des adaptateurs d'intégration — capacité, mode, collect, status, verifySignature.
 *
 * Ressources DB touchées : integration_capabilities
 *
 * À implémenter :
 *   - export interface IntegrationAdapter
 *   - async collect(payload): Promise<Result>
 *   - async status(ref): Promise<Status>
 *   - verifySignature(payload, headers, secret): boolean
 *
 * À respecter :
 *   - Aucun appel réel tant que l'accès n'est pas confirmé.
 *
 * Migrations d'origine : 0015_integration_routing
 */
// integration-adapter — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: integration-adapter');
}
