/**
 * Rôle : Adaptateur Taux de change — regroupe client, mapper, webhook.
 *
 * Dépend de :
 *   - apps/api/src/integrations/fx-rates-provider/fx-rates-provider.client.ts
 *   - apps/api/src/integrations/fx-rates-provider/fx-rates-provider.mapper.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capabilities, integration_exchanges
 *
 * À implémenter :
 *   - @Module({...}) export class Fx-rates-providerModule
 *
 * À respecter :
 *   - Capacités : fx.rates.fetch
 *   - Niveau de preuve : to_choose — ECB / Banque de France
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
// fx-rates-provider.module — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: fx-rates-provider.module');
}
