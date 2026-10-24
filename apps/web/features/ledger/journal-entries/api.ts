/**
 * Rôle : Appels API pour `journal_entries` : liste, détail, création, modification.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : journal_entries
 *
 * À implémenter :
 *   - export async function listJournalEntries()
 *   - export async function getJournalEntries(id: string)
 *   - export async function createJournalEntries(dto)
 *   - export async function updateJournalEntries(id, dto)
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
