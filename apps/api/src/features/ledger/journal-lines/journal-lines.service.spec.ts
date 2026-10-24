/**
 * Rôle : Tests unitaires du service `journal_lines`. Repository mocké via vi.fn(). Vérifie les règles d'application sans DB : validation, mapping, appel du dépôt avec le bon contexte, propagation des erreurs de contrainte.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/journal-lines/journal-lines.service.ts
 *
 * Ressources DB touchées : journal_lines
 *
 * À implémenter :
 *   - describe('JournalLinesService', () => ...)
 *   - it('appelle repository.findById avec ctx et id')
 *   - it('propage les erreurs de contrainte telles quelles')
 *   - it('ne mute pas le contexte si l\'opération échoue')
 *   - it('valide les DTO avant d\'appeler le repository')
 *
 * À respecter :
 *   - Repository mocké via vi.fn() — aucune connexion DB.
 *   - Un service ne fait jamais de SQL : toute requête passe par le dépôt.
 *   - Coverage minimum 80% des branches.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { describe, it } from 'vitest';

/** Tests journal-lines.service.spec. */
describe('journal-lines.service.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
