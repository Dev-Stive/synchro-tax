/**
 * Rôle : Cas d'usage `link-document` de la feature documents. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/documents/documents.module.ts
 *
 * Ressources DB touchées : documents, document_links, document_timestamps
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Link-documentInput): Promise<Link-documentResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0004_accounting, 0008_payments_links, 0016_declarations_advanced
 */
import { Injectable } from '@nestjs/common';

export interface LinkDocumentInput {
  // TODO: champs d'entrée
}

export interface LinkDocumentResult {
  // TODO: champs de sortie
}

/** Cas d'usage `link-document` — transaction unique, audit. */
@Injectable()
export class LinkDocumentUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: LinkDocumentInput,
  ): Promise<LinkDocumentResult> {
    throw new Error('Not implemented: link-document');
  }
}
