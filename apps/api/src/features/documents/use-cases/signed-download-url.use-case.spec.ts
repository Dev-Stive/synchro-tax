/**
 * Rôle : Tests du cas d'usage `signed-download-url`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/documents/use-cases/signed-download-url.use-case.ts
 *
 * Ressources DB touchées : documents, document_links, document_timestamps
 *
 * À implémenter :
 *   - describe('Signed-download-urlUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0004_accounting, 0008_payments_links, 0016_declarations_advanced
 */
import { describe, it } from 'vitest';

/** Tests signed-download-url.use-case.spec. */
describe('signed-download-url.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
