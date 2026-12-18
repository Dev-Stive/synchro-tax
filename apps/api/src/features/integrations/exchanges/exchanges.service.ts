/**
 * Service de consultation du journal append-only des échanges.
 *
 * Il convertit les absences en 404 et expose les pages retournées par le
 * dépôt. Les insertions du journal restent exclusivement sous la
 * responsabilité de `RouteExecutor`.
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  ExchangeResponse,
  ListConnectionExchangesQuery,
  ListExchangesQuery,
  ListExchangesResponse,
} from './exchanges.dto';
import {
  ExchangesRepository,
  type ExchangesPage,
  type CreateExchangeInput,
} from './exchanges.repository';

/** Service applicatif en lecture seule du journal des échanges. */
@Injectable()
export class ExchangesService {
  /**
   * Connecte le service aux lectures SQL isolées par la RLS.
   *
   * @param repository Dépôt de journal en lecture seule.
   */
  constructor(private readonly repository: ExchangesRepository) {}

  /** Enregistre un événement serveur dans le journal append-only. */
  create(input: CreateExchangeInput): Promise<string> {
    return this.repository.create(input);
  }

  /**
   * Retourne une page transversale filtrée du journal.
   *
   * @param ctx Contexte plateforme issu de la session et des guards.
   * @param query Filtres et taille de page validés par Zod.
   * @returns Enveloppe publique paginée et curseur de continuation éventuel.
   */
  async list(
    ctx: RequestContext,
    query: ListExchangesQuery,
  ): Promise<ListExchangesResponse> {
    return toResponsePage(await this.repository.list(ctx, query));
  }

  /**
   * Charge un échange par son identifiant bigint.
   *
   * @param ctx Contexte plateforme issu de la session et des guards.
   * @param id Identifiant bigint décimal validé par le contrôleur.
   * @returns Projection expurgée de l’échange.
   * @throws NotFoundException si l’échange est absent.
   */
  async findById(ctx: RequestContext, id: string): Promise<ExchangeResponse> {
    const record = await this.repository.findById(ctx, id);
    if (!record) throw new NotFoundException('Échange introuvable.');
    return record;
  }

  /**
   * Retourne les échanges rattachés à la connexion du chemin.
   *
   * @param ctx Contexte plateforme issu de la session et des guards.
   * @param connectionId UUID de connexion issu du chemin validé.
   * @param query Filtres de page sans sélecteur client de connexion.
   * @returns Enveloppe publique limitée au parent.
   */
  async listForConnection(
    ctx: RequestContext,
    connectionId: string,
    query: ListConnectionExchangesQuery,
  ): Promise<ListExchangesResponse> {
    await this.assertConnectionExists(ctx, connectionId);
    return toResponsePage(
      await this.repository.listForConnection(ctx, connectionId, query),
    );
  }

  /**
   * Charge un échange en vérifiant le parent de la route imbriquée.
   *
   * @param ctx Contexte plateforme issu de la session et des guards.
   * @param connectionId UUID de la connexion parent.
   * @param id Identifiant bigint de l’échange.
   * @returns Projection si l’échange appartient à la connexion indiquée.
   * @throws NotFoundException si l’échange est absent ou rattaché à un autre parent.
   */
  async findForConnection(
    ctx: RequestContext,
    connectionId: string,
    id: string,
  ): Promise<ExchangeResponse> {
    const record = await this.repository.findForConnection(
      ctx,
      connectionId,
      id,
    );
    if (!record) throw new NotFoundException('Échange introuvable.');
    return record;
  }

  /**
   * Vérifie le parent avant de présenter une liste imbriquée.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param connectionId UUID de la connexion parente.
   * @throws NotFoundException si la connexion est absente.
   */
  private async assertConnectionExists(
    ctx: RequestContext,
    connectionId: string,
  ): Promise<void> {
    if (!(await this.repository.connectionExists(ctx, connectionId))) {
      throw new NotFoundException('Connexion introuvable.');
    }
  }
}

/**
 * Convertit une page interne du dépôt en contrat de réponse HTTP.
 *
 * @param page Résultats ordonnés et curseur éventuellement calculé.
 * @returns Enveloppe publique contenant `items` et `nextCursor`.
 */
function toResponsePage(page: ExchangesPage): ListExchangesResponse {
  return { items: page.rows, nextCursor: page.nextCursor };
}
