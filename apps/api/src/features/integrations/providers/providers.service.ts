/**
 * Règles applicatives du catalogue plateforme des fournisseurs d’intégration.
 *
 * Le service convertit les absences en réponses 404, valide les invariants
 * dépendant de l’état courant et adapte la page SQL à l’enveloppe HTTP
 * standardisée. Le dépôt reste l’unique propriétaire des requêtes SQL.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  CreateProviderDto,
  ListProvidersQuery,
  UpdateProviderDto,
} from './providers.dto';
import { ProvidersRepository, type ProviderRow } from './providers.repository';

/**
 * Service d’application qui orchestre les opérations exposées par
 * `ProvidersController` sans contenir de SQL ni de logique HTTP de routage.
 */
@Injectable()
export class ProvidersService {
  /**
   * Connecte le service métier à son adaptateur de persistance.
   *
   * @param repo Dépôt SQL du catalogue fournisseur.
   */
  constructor(private readonly repo: ProvidersRepository) {}

  /**
   * Lit la projection publique d’un fournisseur de la plateforme.
   *
   * @param ctx Contexte authentifié, transmis au dépôt pour la RLS.
   * @param id UUID du fournisseur recherché.
   * @returns Projection explicite du fournisseur.
   * @throws NotFoundException si aucun fournisseur ne porte cet UUID.
   */
  async findById(ctx: RequestContext, id: string): Promise<ProviderRow> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw new NotFoundException('Fournisseur introuvable.');
    return row;
  }

  /**
   * Retourne une page du catalogue avec l’enveloppe HTTP commune `items`.
   *
   * Les lignes SQL ne sont pas exposées sous le nom de propriété interne
   * `rows`; seul le curseur opaque de continuation accompagne la page.
   *
   * @param ctx Contexte authentifié de la requête.
   * @param query Filtres et paramètres de pagination validés par Zod.
   * @returns Fournisseurs de la page et curseur de continuation éventuel.
   */
  async list(
    ctx: RequestContext,
    query: ListProvidersQuery,
  ): Promise<{ items: ProviderRow[]; nextCursor: string | null }> {
    const page = await this.repo.list(ctx, query);
    return { items: page.rows, nextCursor: page.nextCursor };
  }

  /**
   * Crée un fournisseur après contrôle de la cohérence de ses preuves.
   *
   * Le schéma Zod répète déjà ce contrôle à la frontière HTTP. Le service le
   * conserve pour que les autres appelants applicatifs ne puissent pas créer
   * un état invalide en contournant le contrôleur.
   *
   * @param ctx Contexte authentifié de la requête.
   * @param dto Données validées et complétées par leurs valeurs par défaut.
   * @returns Fournisseur persisté avec sa projection publique.
   * @throws BadRequestException si un état API connu ne possède aucune preuve.
   */
  create(ctx: RequestContext, dto: CreateProviderDto): Promise<ProviderRow> {
    this.assertEvidence(dto.apiAvailability, dto.evidenceUrls);
    return this.repo.create(ctx, dto);
  }

  /**
   * Met à jour les champs fournis après validation de l’état résultant.
   *
   * La contrainte `integration_providers_evidence` impose une URL de preuve
   * dès que l’état API n’est plus `unknown`. Le service fusionne le patch avec
   * la ligne persistée pour produire une erreur client explicite; la
   * contrainte PostgreSQL demeure la protection finale contre les courses
   * entre requêtes concurrentes.
   *
   * @param ctx Contexte authentifié de la requête.
   * @param id UUID du fournisseur à modifier.
   * @param dto Patch partiel validé par Zod.
   * @returns Fournisseur mis à jour.
   * @throws NotFoundException si le fournisseur n’existe plus.
   * @throws BadRequestException si l’état final n’a pas la preuve requise.
   */
  async update(
    ctx: RequestContext,
    id: string,
    dto: UpdateProviderDto,
  ): Promise<ProviderRow> {
    const current = await this.findById(ctx, id);
    const availability = dto.apiAvailability ?? current.apiAvailability;
    const evidenceUrls = dto.evidenceUrls ?? current.evidenceUrls;
    this.assertEvidence(availability, evidenceUrls);

    const updated = await this.repo.update(ctx, id, dto);
    if (!updated) throw new NotFoundException('Fournisseur introuvable.');
    return updated;
  }

  /**
   * Supprime un fournisseur uniquement si aucune ressource ne le référence.
   *
   * Le dépôt laisse les clés étrangères appliquer les relations réelles et
   * traduit la violation de dépendance en conflit 409 sûr. Cette méthode
   * homogénéise le cas où l’identifiant n’existe pas en réponse 404.
   *
   * @param ctx Contexte authentifié de la requête.
   * @param id UUID du fournisseur à supprimer.
   * @returns Une promesse résolue lorsque la suppression a réussi.
   * @throws NotFoundException si le fournisseur n’existe pas.
   * @throws ConflictException si une ressource le référence encore.
   */
  async delete(ctx: RequestContext, id: string): Promise<void> {
    const deleted = await this.repo.delete(ctx, id);
    if (!deleted) throw new NotFoundException('Fournisseur introuvable.');
  }

  /**
   * Garantit l’invariant de preuve au niveau de la couche applicative.
   *
   * @param availability État API courant ou demandé.
   * @param evidenceUrls Liste des sources justificatives finales.
   * @throws BadRequestException si un état différent de `unknown` n’a pas
   *         de source HTTPS associée.
   */
  private assertEvidence(
    availability: CreateProviderDto['apiAvailability'],
    evidenceUrls: readonly string[],
  ): void {
    if (availability === 'unknown' || evidenceUrls.length > 0) return;

    throw new BadRequestException({
      type: 'https://guc.cm/errors/integration-provider-evidence-required',
      title: 'Preuve API manquante',
      status: 400,
      detail:
        'Au moins une URL de preuve est requise lorsque la disponibilité API est connue.',
      code: 'integrations.provider_evidence_required',
    });
  }
}
