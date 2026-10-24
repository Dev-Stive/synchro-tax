/**
 * Rôle : Cas d'usage `prepare-declaration` de la feature declarations. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/declarations.module.ts
 *
 * Ressources DB touchées : declaration_cases, declaration_events, declaration_review_flags
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Prepare-declarationInput): Promise<Prepare-declarationResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0007_tax_declarations, 0016_declarations_advanced
 */
import { Injectable } from '@nestjs/common';

export interface PrepareDeclarationInput {
  // TODO: champs d'entrée
}

export interface PrepareDeclarationResult {
  // TODO: champs de sortie
}

/** Cas d'usage `prepare-declaration` — transaction unique, audit. */
@Injectable()
export class PrepareDeclarationUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: PrepareDeclarationInput,
  ): Promise<PrepareDeclarationResult> {
    throw new Error('Not implemented: prepare-declaration');
  }
}
