/**
 * Orchestration des commandes de souscription et de leur paiement.
 *
 * Le cas d’utilisation coordonne la souscription tenant avec la façade de
 * paiement. Le prix, la devise, le fournisseur et la connexion sont résolus
 * côté serveur et enregistrés avant tout appel distant.
 */
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';

import type { RequestContext } from '../../../common/decorators/current-context.decorator.js';
import type { AppConfiguration } from '../../../config/configuration.js';
import { normalizePaymentStatus } from '../../../integrations/payment-gateway/payment-gateway.mapper.js';
import { PaymentGatewayService } from '../../../integrations/payment-gateway/payment-gateway.service.js';
import type {
  ProcessedSubscriptionChargeEvent,
  SubscriptionChargeWebhookContext,
} from './subscriptions-lifecycle.repository.js';
import { IntegrationSubscriptionLifecycleRepository } from './subscriptions-lifecycle.repository.js';
import type {
  CreateIntegrationSubscriptionInput,
  StartSubscriptionCheckoutInput,
  UpdateIntegrationSubscriptionInput,
} from './subscriptions.dto.js';

/** Résultat interne du démarrage de paiement, sans projection HTTP. */
export interface StartedSubscriptionCheckout {
  /** UUID interne de la charge, ou null si le plan est gratuit. */
  chargeId: string | null;
  /** URL hébergée par le prestataire, ou null pour un plan gratuit. */
  checkoutUrl: string | null;
}

/** Orchestration des mutations organisationnelles de souscription. */
@Injectable()
export class IntegrationSubscriptionLifecycleUseCase {
  /**
   * @param repository Dépôt isolant les écritures et les snapshots tarifaires.
   * @param paymentGateway Façade qui route collectes et statuts par l’exécuteur central.
   * @param config Configuration typée des URLs publiques.
   */
  constructor(
    private readonly repository: IntegrationSubscriptionLifecycleRepository,
    private readonly paymentGateway: PaymentGatewayService,
    private readonly config: ConfigService<AppConfiguration, true>,
  ) {}

  /**
   * Crée une demande d’abonnement à un plan actif, sans l’activer.
   *
   * @param ctx Session authentifiée et portée tenant établies par les guards.
   * @param input Plan sélectionné; aucune donnée tarifaire n’est acceptée.
   * @returns UUID de la demande à relire dans la portée tenant.
   * @throws BadRequestException si l’identité ou l’organisation active manque.
   */
  create(
    ctx: RequestContext,
    input: CreateIntegrationSubscriptionInput,
  ): Promise<string> {
    const { organizationId } = requireActor(ctx);
    return this.repository.createPending(ctx, organizationId, input.planId);
  }

  /**
   * Change le plan d’une demande pending avant la première charge.
   *
   * @param ctx Session authentifiée et portée tenant établies par les guards.
   * @param subscriptionId UUID de la souscription.
   * @param input Nouveau plan actif du même fournisseur.
   * @returns `true` si le snapshot tarifaire a été actualisé.
   */
  update(
    ctx: RequestContext,
    subscriptionId: string,
    input: UpdateIntegrationSubscriptionInput,
  ): Promise<boolean> {
    const { organizationId } = requireActor(ctx);
    return this.repository.updatePendingPlan(
      ctx,
      organizationId,
      subscriptionId,
      input.planId,
    );
  }

  /**
   * Annule la souscription tenant et invalide toute charge encore ouverte.
   *
   * @param ctx Session authentifiée et portée tenant établies par les guards.
   * @param subscriptionId UUID de la souscription.
   * @returns `true` si l’annulation a été enregistrée.
   */
  cancel(ctx: RequestContext, subscriptionId: string): Promise<boolean> {
    const { organizationId } = requireActor(ctx);
    return this.repository.cancel(ctx, organizationId, subscriptionId);
  }

  /**
   * Réserve une charge puis demande au prestataire une URL de paiement.
   *
   * L’activation est exclusivement confiée au traitement du webhook signé,
   * après interrogation du statut distant et comparaison du montant/devise.
   *
   * @param ctx Session et organisation active.
   * @param subscriptionId UUID de la souscription pending.
   * @param input Canal et coordonnées facultatives du payeur.
   * @param idempotencyKey Clé `Idempotency-Key` requise par l’intercepteur global.
   * @returns Charge et URL hébergée, ou valeurs nulles pour un plan gratuit.
   * @throws BadRequestException si le contexte, le courriel ou la clé est invalide.
   * @throws ConflictException si la souscription ou une charge n’est plus modifiable.
   * @throws ServiceUnavailableException si aucune route de paiement sûre n’est active.
   */
  async startCheckout(
    ctx: RequestContext,
    subscriptionId: string,
    input: StartSubscriptionCheckoutInput,
    idempotencyKey: string,
  ): Promise<StartedSubscriptionCheckout> {
    const { organizationId, userId } = requireActor(ctx);
    if (!/^[\x21-\x7e]{8,120}$/.test(idempotencyKey)) {
      throw new BadRequestException(
        'Une clé Idempotency-Key valide est requise pour le paiement.',
      );
    }

    const payerEmail = input.payerEmail ?? ctx.user?.email;
    if (!payerEmail) {
      throw new BadRequestException(
        'Un courriel de payeur est requis pour créer le paiement.',
      );
    }

    const reusableCheckout = await this.repository.findReusableCheckout(
      ctx,
      organizationId,
      subscriptionId,
      idempotencyKey,
    );
    if (reusableCheckout?.checkoutUrl) {
      return {
        chargeId: reusableCheckout.id,
        checkoutUrl: reusableCheckout.checkoutUrl,
      };
    }

    if (
      !(await this.repository.requiresPayment(
        ctx,
        organizationId,
        subscriptionId,
      ))
    ) {
      return { chargeId: null, checkoutUrl: null };
    }

    const selectedRoute = await this.paymentGateway.selectCollectionRoute(
      organizationId,
      'CM',
    );
    if (!selectedRoute) {
      throw new ServiceUnavailableException(
        'Aucune route de paiement active et autorisée n’est configurée.',
      );
    }

    const chargeSetup = await this.repository.createCharge(
      ctx,
      organizationId,
      subscriptionId,
      userId,
      idempotencyKey,
      createMerchantReference(),
      selectedRoute,
    );
    if (!chargeSetup.charge) {
      return { chargeId: null, checkoutUrl: null };
    }

    const charge = chargeSetup.charge;
    if (charge.checkoutUrl) {
      return { chargeId: charge.id, checkoutUrl: charge.checkoutUrl };
    }
    if (!chargeSetup.configuration) {
      throw new ServiceUnavailableException(
        'La configuration de la route de paiement n’est plus disponible.',
      );
    }

    const callbackUrl = new URL(
      '/',
      this.config.get('web.publicUrl', { infer: true }),
    );
    callbackUrl.searchParams.set('integration_subscription', subscriptionId);

    let result;
    try {
      result = await this.paymentGateway.collect({
        organizationId,
        countryCode: 'CM',
        connectionId: selectedRoute.connectionId,
        payload: {
          amount: charge.amount,
          currency: charge.currency,
          reference: charge.internalReference,
          email: payerEmail,
          ...((input.payerPhone ?? ctx.user?.phoneE164)
            ? { phone: input.payerPhone ?? ctx.user?.phoneE164 }
            : {}),
          description: 'Souscription d’intégration GUC',
          callbackUrl: callbackUrl.toString(),
        },
        relatedObject: {
          type: 'integration_subscription_charge',
          id: charge.id,
        },
        correlationId: ctx.correlationId ?? randomUUID(),
      });
    } catch (error) {
      await this.repository.markChargeFailed(
        ctx,
        organizationId,
        charge.id,
        safeFailureReason(error),
      );
      throw error;
    }

    if (result.outcome !== 'pending') {
      await this.repository.markChargeFailed(
        ctx,
        organizationId,
        charge.id,
        result.attempts.at(-1)?.error ??
          result.reason ??
          'provider_rejected_initialization',
      );
      throw new BadGatewayException(
        'Le prestataire n’a pas accepté la création du paiement.',
      );
    }

    const providerReference = result.providerReference;
    const checkoutUrl = readCheckoutUrl(result.metadata);
    if (!providerReference || !checkoutUrl) {
      await this.repository.markChargeFailed(
        ctx,
        organizationId,
        charge.id,
        'provider_response_incomplete',
      );
      throw new BadGatewayException(
        'La réponse du prestataire ne contient pas les informations de paiement requises.',
      );
    }

    await this.repository.markChargePending(
      ctx,
      organizationId,
      charge.id,
      providerReference,
      checkoutUrl,
    );
    return { chargeId: charge.id, checkoutUrl };
  }

  /**
   * Vérifie un webhook de paiement et consulte le statut par la route d’origine.
   *
   * Le corps brut est vérifié avant l’appel de statut; la réponse distante doit
   * confirmer la référence, le montant, la devise et l’état de l’événement.
   *
   * @param providerCode Fournisseur déterminé par le chemin public du webhook.
   * @param rawBody Octets exacts reçus par Express (`rawBody: true`).
   * @param headers En-têtes HTTP reçus, utilisés pour la signature HMAC.
   * @returns Résultat compact et idempotent du traitement.
   * @throws BadRequestException si le corps est absent ou malformé.
   * @throws UnauthorizedException si la signature est invalide.
   * @throws NotFoundException si aucune charge ne correspond à la référence.
   * @throws ServiceUnavailableException si la vérification distante échoue.
   * @throws ConflictException si les données financières ne concordent pas.
   */
  async processWebhook(
    providerCode: string,
    rawBody: Buffer,
    headers: Readonly<Record<string, string | string[] | undefined>>,
  ): Promise<ProcessedSubscriptionChargeEvent> {
    if (rawBody.length === 0) {
      throw new InternalServerErrorException(
        'Le serveur n’a pas conservé le corps brut du webhook.',
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestException(
        'Le corps du webhook n’est pas un JSON valide.',
      );
    }

    let event;
    try {
      event = this.paymentGateway.mapWebhook(providerCode, body, rawBody);
    } catch {
      throw new BadRequestException(
        'Le corps du webhook ne respecte pas le format de paiement attendu.',
      );
    }

    const charge = await this.repository.findChargeForWebhook(
      event.payment.reference,
    );
    if (!charge) {
      throw new NotFoundException(
        'Aucune charge de souscription ne correspond à cette référence.',
      );
    }
    if (charge.providerCode !== providerCode) {
      throw new NotFoundException(
        'Aucune charge de souscription ne correspond à ce fournisseur.',
      );
    }
    if (!charge.baseUrl || !charge.secretReference || !charge.accessConfirmed) {
      throw new ServiceUnavailableException(
        'La connexion de paiement associée à cette charge n’est plus autorisée.',
      );
    }

    const context = createWebhookAdapterContext(charge, randomUUID());
    let signatureVerified = false;
    try {
      signatureVerified = await this.paymentGateway.verifyWebhook(
        charge.providerCode,
        rawBody,
        headers,
        context,
      );
    } catch {
      await this.paymentGateway.recordWebhookExchange({
        providerCode: charge.providerCode,
        connectionId: charge.connectionId,
        correlationId: context.correlationId,
        chargeId: charge.chargeId,
        eventId: event.eventId,
        eventType: event.eventType,
        signatureVerified: false,
        errorCode: 'signature_verification_unavailable',
      });
      throw new ServiceUnavailableException(
        'La signature du webhook ne peut pas être vérifiée pour le moment.',
      );
    }
    await this.paymentGateway.recordWebhookExchange({
      providerCode: charge.providerCode,
      connectionId: charge.connectionId,
      correlationId: context.correlationId,
      chargeId: charge.chargeId,
      eventId: event.eventId,
      eventType: event.eventType,
      signatureVerified,
      errorCode: signatureVerified ? null : 'invalid_signature',
    });
    if (!signatureVerified) {
      throw new UnauthorizedException('La signature du webhook est invalide.');
    }

    let remote;
    try {
      remote = await this.paymentGateway.verifyStatus({
        organizationId: charge.organizationId,
        connectionId: charge.connectionId,
        providerReference: event.payment.reference,
        relatedObject: {
          type: 'integration_subscription_charge',
          id: charge.chargeId,
        },
        correlationId: context.correlationId,
      });
    } catch {
      throw new ServiceUnavailableException(
        'Le statut de paiement ne peut pas être vérifié pour le moment.',
      );
    }

    const remoteStatus = normalizePaymentStatus(
      remote.metadata?.providerStatus,
    );
    const remoteAmount = readMetadataString(remote.metadata, 'amount');
    const remoteCurrency = readMetadataString(remote.metadata, 'currency');
    if (
      !remoteStatus ||
      remoteAmount === null ||
      remoteCurrency === null ||
      remote.providerReference !== event.payment.reference
    ) {
      throw new ServiceUnavailableException(
        'Le statut distant ne contient pas les preuves de paiement requises.',
      );
    }
    const authoritativeAmount = normalizeMoney(remoteAmount);
    const expectedAmount = normalizeMoney(charge.amount);
    if (
      authoritativeAmount === null ||
      expectedAmount === null ||
      authoritativeAmount !== expectedAmount ||
      remoteCurrency.toUpperCase() !== charge.currency.toUpperCase()
    ) {
      throw new ConflictException(
        'Le montant ou la devise du paiement distant ne correspond pas à la charge.',
      );
    }
    if (remoteStatus !== event.payment.status) {
      throw new ServiceUnavailableException(
        'Le statut distant ne concorde pas encore avec l’événement reçu.',
      );
    }

    return this.repository.processVerifiedWebhook(charge, event, remoteStatus);
  }
}

/**
 * Exige une session membre dans une organisation active.
 *
 * @param ctx Contexte construit par les guards de session et d’organisation.
 * @returns Identifiants nécessaires aux écritures tenant.
 * @throws BadRequestException si le contexte attendu est absent.
 */
function requireActor(ctx: RequestContext): {
  organizationId: string;
  userId: string;
} {
  if (!ctx.organizationId) {
    throw new BadRequestException(
      'Une organisation active est requise pour gérer une souscription.',
    );
  }
  if (!ctx.userId || !ctx.user) {
    throw new BadRequestException(
      'Une session authentifiée est requise pour gérer une souscription.',
    );
  }
  return { organizationId: ctx.organizationId, userId: ctx.userId };
}

/**
 * Génère une référence marchande aléatoire, ne contenant aucune donnée client.
 *
 * @returns Référence unique compatible avec la contrainte SQL.
 */
function createMerchantReference(): string {
  return `GUC-${randomUUID().replaceAll('-', '').toUpperCase()}`;
}

/**
 * Construit le contexte système pour une vérification serveur-à-serveur.
 *
 * @param charge Charge trouvée par sa référence marchande.
 * @param correlationId UUID de corrélation généré côté serveur.
 * @returns Contexte d’adaptateur minimal, sans données client.
 */
function createWebhookAdapterContext(
  charge: SubscriptionChargeWebhookContext,
  correlationId: string,
) {
  return {
    connection: {
      id: charge.connectionId,
      code: charge.connectionCode,
      environment: charge.environment,
      baseUrl: charge.baseUrl,
      secretReference: charge.secretReference,
      accessConfirmed: charge.accessConfirmed,
    },
    correlationId,
    capability: 'payment.status',
    organizationId: charge.organizationId,
    relatedObject: {
      type: 'integration_subscription_charge',
      id: charge.chargeId,
    },
  };
}

/**
 * Lit une chaîne non vide dans les métadonnées non fiables d’un adaptateur.
 *
 * @param metadata Métadonnées de statut normalisées.
 * @param key Clé attendue.
 * @returns Chaîne nettoyée, ou null si le champ n’est pas présent.
 */
function readMetadataString(
  metadata: Readonly<Record<string, unknown>> | undefined,
  key: string,
): string | null {
  const value = metadata?.[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Normalise un montant à deux décimales pour une comparaison sans flottants.
 *
 * @param value Montant décimal sous forme textuelle.
 * @returns Nombre entier de centimes, ou null pour une forme invalide.
 */
function normalizeMoney(value: string): bigint | null {
  if (!/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

/**
 * Récupère une URL HTTPS hébergée depuis les métadonnées nettoyées.
 *
 * @param metadata Métadonnées de résultat provenant de l’adaptateur.
 * @returns URL HTTPS, ou null si le champ n’est pas conforme.
 */
function readCheckoutUrl(
  metadata: Readonly<Record<string, unknown>> | undefined,
): string | null {
  const candidate = metadata?.checkoutUrl;
  if (typeof candidate !== 'string') return null;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' &&
      url.username.length === 0 &&
      url.password.length === 0
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/**
 * Convertit les erreurs d’adaptateur connues en motifs persistés non sensibles.
 *
 * @param error Erreur interceptée durant l’appel distant.
 * @returns Code court ne contenant ni message distant ni donnée personnelle.
 */
function safeFailureReason(error: unknown): string {
  if (error instanceof Error && /^payment_[a-z0-9_]+$/.test(error.message)) {
    return error.message.slice(0, 80);
  }
  return 'payment_initialization_error';
}
