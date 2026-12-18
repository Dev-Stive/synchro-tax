/**
 * Réception commune des webhooks de paiement.
 *
 * Le contrôleur ne connaît ni la charge ni le fournisseur concret. Le cycle
 * de souscription retrouve la charge par sa référence, compare le fournisseur
 * du chemin à celui enregistré, fait vérifier la signature par l’adaptateur,
 * puis confirme le statut distant via `PaymentGatewayService`.
 */
import {
  BadRequestException,
  Controller,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { Public } from '../../common/decorators/public.decorator.js';
import { PaymentSubscriptionWebhookResponse } from '../../features/integrations/subscriptions/subscriptions.dto.js';
import { IntegrationSubscriptionLifecycleUseCase } from '../../features/integrations/subscriptions/subscriptions-lifecycle.use-case.js';

/** Reçoit des notifications publiques, authentifiées par la signature du fournisseur. */
@ApiTags('webhooks/payments')
@Controller('webhooks/payments')
export class PaymentGatewayWebhookController {
  constructor(
    private readonly lifecycle: IntegrationSubscriptionLifecycleUseCase,
  ) {}

  /**
   * Traite un événement de paiement pour le fournisseur indiqué.
   *
   * Le segment fournisseur est seulement un sélecteur de contrat : il est
   * recoupé avec la charge trouvée en base avant toute vérification de signature.
   * Le payload brut n’est ni renvoyé ni conservé par le contrôleur.
   *
   * @param providerCode Code stable du fournisseur, provenant du chemin.
   * @param request Requête contenant le corps brut conservé par Nest.
   * @returns État compact du traitement idempotent.
   * @throws BadRequestException si le fournisseur, le JSON ou l’événement est invalide.
   * @throws InternalServerErrorException si `rawBody: true` n’est pas activé.
   */
  @Post(':providerCode')
  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Recevoir un webhook de paiement',
    description:
      'Normalise l’événement selon le fournisseur, vérifie sa signature et interroge le statut distant avant toute transition de souscription.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      description:
        'Événement JSON du fournisseur. Sa structure est validée par le mapper associé et le corps brut n’est pas persisté.',
      additionalProperties: true,
    },
  })
  @ApiResponse({
    status: 202,
    description: 'Webhook authentifié et traité ou déjà dédupliqué.',
    type: PaymentSubscriptionWebhookResponse,
  })
  @ApiResponse({
    status: 400,
    description: 'Fournisseur ou événement invalide.',
  })
  @ApiResponse({
    status: 401,
    description: 'Signature du fournisseur invalide.',
  })
  @ApiResponse({
    status: 404,
    description: 'Charge correspondante introuvable.',
  })
  @ApiResponse({
    status: 503,
    description: 'Vérification distante temporairement indisponible.',
  })
  async handle(
    @Param('providerCode') providerCode: string,
    @Req() request: Request,
  ): Promise<PaymentSubscriptionWebhookResponse> {
    if (!/^[a-z0-9_]{2,64}$/.test(providerCode)) {
      throw new BadRequestException('Le code du fournisseur est invalide.');
    }

    const rawBody = (request as Request & { rawBody?: Buffer }).rawBody;
    if (!rawBody || rawBody.length === 0) {
      throw new InternalServerErrorException(
        'Le serveur n’a pas conservé le corps brut du webhook.',
      );
    }
    const result = await this.lifecycle.processWebhook(
      providerCode,
      rawBody,
      request.headers,
    );
    return {
      received: true,
      duplicate: result.duplicate,
      status: result.status,
    };
  }
}
