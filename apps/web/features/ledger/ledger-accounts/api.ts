/**
 * Rôle : Appels API pour `ledger_accounts` : liste, détail, création, modification.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : ledger_accounts
 *
 * À implémenter :
 *   - export async function listLedgerAccounts()
 *   - export async function getLedgerAccounts(id: string)
 *   - export async function createLedgerAccounts(dto)
 *   - export async function updateLedgerAccounts(id, dto)
 *
 * À respecter :
 *   - Utiliser fetch typé depuis lib/api/client.ts.
 *   - Jamais de logique métier ici — seulement appels HTTP.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
// api — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: api');
}
