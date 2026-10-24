/**
 * Rôle : Tests unitaires du service `credit_note_applications`. Repository mocké via vi.fn(). Vérifie les règles d'application sans DB : validation, mapping, appel du dépôt avec le bon contexte, propagation des erreurs de contrainte.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/credit-note-applications/credit-note-applications.service.ts
 *
 * Ressources DB touchées : credit_note_applications
 *
 * À implémenter :
 *   - describe('CreditNoteApplicationsService', () => ...)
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
 * Migrations d'origine : 0018_commerce_payroll
 */
import { describe, it } from 'vitest';

/** Tests credit-note-applications.service.spec. */
describe('credit-note-applications.service.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
