/**
 * Rôle : Adaptateur DGI Cameroun (ATOM) — regroupe client, mapper, webhook.
 *
 * Dépend de :
 *   - apps/api/src/integrations/cm-dgi-atom/cm-dgi-atom.client.ts
 *   - apps/api/src/integrations/cm-dgi-atom/cm-dgi-atom.mapper.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capabilities, integration_exchanges
 *
 * À implémenter :
 *   - @Module({...}) export class Cm-dgi-atomModule
 *
 * À respecter :
 *   - Capacités : tax.declaration.submit, tax.declaration.status, tax.attestation.fetch
 *   - Niveau de preuve : reported_unconfirmed — confirmer l'accès DGI avant tout appel réel
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
// cm-dgi-atom.module — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: cm-dgi-atom.module');
}
