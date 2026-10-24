/**
 * Rôle : Exécute une route d'intégration dans l'ordre, journalise chaque étape, applique le repli manuel/différé.
 *
 * Dépend de :
 *   - apps/api/src/integrations/integration-adapter.ts
 *
 * Ressources DB touchées : integration_routes, integration_health, integration_exchanges
 *
 * À implémenter :
 *   - export class RouteExecutor
 *   - async execute(ctx, capability, payload): Promise<Result>
 *   - async fallback(ctx, capability): Promise<Fallback>
 *
 * À respecter :
 *   - Jamais de faux succès : status=confirmed seulement si le système externe confirme.
 *   - Circuit breaker alimenté par integration_health.
 *
 * Migrations d'origine : 0009_platform, 0015_integration_routing
 */
// route-executor — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: route-executor');
}
