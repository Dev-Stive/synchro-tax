/**
 * Service de consultation du journal des webhooks entrants.
 *
 * La ressource demeure en lecture seule : les contrôleurs webhook insèrent
 * les événements, tandis que le trigger PostgreSQL protège l’identité et les
 * données d’origine. Ce service ne reçoit ni ne renvoie le payload brut.
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  InboundEventResponse,
  ListConnectionInboundEventsQuery,
  ListInboundEventsQuery,
  ListInboundEventsResponse,
} from './inbound-events.dto';
import {
  InboundEventsRepository,
  type InboundEventsPage,
} from './inbound-events.repository';

/** Service applicatif en lecture seule des événements entrants. */
@Injectable()
export class InboundEventsService {
  /**
   * Connecte le service aux lectures SQL isolées par la RLS.
   *
   * @param repository Dépôt en lecture seule du journal webhook.
   */
  constructor(private readonly repository: InboundEventsRepository) {}

  /**
   * Retourne une page transversale filtrée des événements entrants.
   *
   * @param ctx Contexte plateforme issu de la session et des guards.
   * @param query Filtres et taille de page validés par Zod.
   * @returns Enveloppe publique sans payload ni message d’erreur interne.
   */
  async list(
    ctx: RequestContext,
    query: ListInboundEventsQuery,
  ): Promise<ListInboundEventsResponse> {
    return toResponsePage(await this.repository.list(ctx, query));
  }

  /**
   * Charge un événement entrant par son identifiant bigint.
   *
   * @param ctx Contexte plateforme issu de la session et des guards.
   * @param id Identifiant bigint décimal validé par le contrôleur.
   * @returns Projection minimisée de l’événement.
   * @throws NotFoundException si l’événement est absent.
   */
  async findById(
    ctx: RequestContext,
    id: string,
  ): Promise<InboundEventResponse> {
    const record = await this.repository.findById(ctx, id);
    if (!record) throw new NotFoundException('Événement entrant introuvable.');
    return record;
  }

  /**
   * Retourne les événements reçus sur la connexion du chemin.
   *
   * @param ctx Contexte plateforme issu de la session et des guards.
   * @param connectionId UUID de connexion issu du chemin validé.
   * @param query Filtres de page sans sélecteur client de connexion.
   * @returns Page limitée au parent demandé.
   */
  async listForConnection(
    ctx: RequestContext,
    connectionId: string,
    query: ListConnectionInboundEventsQuery,
  ): Promise<ListInboundEventsResponse> {
    await this.assertConnectionExists(ctx, connectionId);
    return toResponsePage(
      await this.repository.listForConnection(ctx, connectionId, query),
    );
  }

  /**
   * Charge un événement en vérifiant son appartenance à la connexion du chemin.
   *
   * @param ctx Contexte plateforme issu de la session et des guards.
   * @param connectionId UUID de la connexion parent.
   * @param id Identifiant bigint de l’événement.
   * @returns Projection si l’événement appartient à la connexion indiquée.
   * @throws NotFoundException si l’événement est absent ou rattaché à un autre parent.
   */
  async findForConnection(
    ctx: RequestContext,
    connectionId: string,
    id: string,
  ): Promise<InboundEventResponse> {
    const record = await this.repository.findForConnection(
      ctx,
      connectionId,
      id,
    );
    if (!record) throw new NotFoundException('Événement entrant introuvable.');
    return record;
  }

  /**
   * Vérifie le parent avant de présenter une liste d’événements imbriquée.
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
 * Convertit la page SQL en enveloppe HTTP publique.
 *
 * @param page Projection interne et curseur de continuation éventuel.
 * @returns Enveloppe publique `items`/`nextCursor`.
 */
function toResponsePage(page: InboundEventsPage): ListInboundEventsResponse {
  return {
    items: page.rows,
    nextCursor: page.nextCursor,
  };
}
