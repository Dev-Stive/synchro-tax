/**
 * Rôle : Tests du cas d'usage `masked-lookup`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/support/use-cases/masked-lookup.use-case.ts
 *
 * Ressources DB touchées : support_tickets, support_ticket_messages
 *
 * À implémenter :
 *   - describe('Masked-lookupUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0009_platform
 */
import { describe, it } from 'vitest';

/** Tests masked-lookup.use-case.spec. */
describe('masked-lookup.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
