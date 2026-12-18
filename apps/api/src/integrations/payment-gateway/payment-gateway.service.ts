/**
 * Façade applicative unique des paiements externes.
 *
 * Les workflows métier ne connaissent ni l’API HTTP d’un fournisseur, ni sa
 * sélection, ni ses secrets. Les collectes et vérifications de statut passent
 * toujours par `RouteExecutor`, qui applique les capacités, les connexions,
 * la priorité et les contrôles de santé configurés en base.
 */
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';

import {
  INTEGRATION_ADAPTERS,
  type IntegrationAdapter,
  type IntegrationContext,
} from '../adapter.js';
import {
  RouteExecutor,
  type ExecuteResult,
  type SelectedIntegrationRoute,
} from '../route-executor.js';
import { ExchangesService } from '../../features/integrations/exchanges/exchanges.service.js';
import { mapPaymentWebhook } from './payment-gateway.mapper.js';
import type { PaymentWebhookEvent } from './payment-gateway.mapper.js';

/** Entrée serveur minimale d’une collecte de paiement. */
export interface CollectPaymentInput {
  /** UUID de l’organisation à laquelle rattacher l’appel. */
  organizationId: string;
  /** Pays ISO de l’organisation, utilisé pour sélectionner la route. */
  countryCode?: string;
  /** UUID de la connexion plateforme préalablement sélectionnée. */
  connectionId: string;
  /** Montant, devise et données de paiement nécessaires au fournisseur. */
  payload: Readonly<Record<string, unknown>>;
  /** Ressource métier concernée pour les journaux d’échange. */
  relatedObject: { type: string; id: string };
  /** UUID conservé entre la charge, l’appel et les événements de suivi. */
  correlationId: string;
}

/** Entrée serveur d’une vérification de statut sur la connexion d’origine. */
export interface VerifyPaymentStatusInput {
  /** UUID de l’organisation propriétaire de la charge. */
  organizationId: string;
  /** UUID de la connexion enregistrée sur la charge. */
  connectionId: string;
  /** Référence distante immuable attribuée par le fournisseur. */
  providerReference: string;
  /** Ressource métier concernée pour l’audit. */
  relatedObject: { type: string; id: string };
  /** UUID de corrélation d’origine. */
  correlationId: string;
}

/** Façade unique consommée par les workflows de paiement. */
@Injectable()
export class PaymentGatewayService {
  private readonly logger = new Logger(PaymentGatewayService.name);

  constructor(
    private readonly routeExecutor: RouteExecutor,
    private readonly exchanges: ExchangesService,
    @Optional()
    @Inject(INTEGRATION_ADAPTERS)
    private readonly adapters: readonly IntegrationAdapter[] = [],
  ) {}

  /**
   * Résout la connexion plateforme qui pourra accepter une collecte.
   *
   * La sélection ne réalise aucun appel réseau. Les contrôles de capacité,
   * disponibilité, mode, priorité et état du breaker restent centralisés dans
   * `RouteExecutor`.
   *
   * @param organizationId Organisation à servir.
   * @param countryCode Pays utilisé par la politique de routage.
   * @returns Route disponible, ou null si le catalogue n’en expose aucune.
   */
  selectCollectionRoute(
    organizationId: string,
    countryCode?: string,
  ): Promise<SelectedIntegrationRoute | null> {
    return this.routeExecutor.selectPlatformRoute({
      capability: 'payment.collect',
      organizationId,
      countryCode,
    });
  }

  /**
   * Exécute une collecte via la route épinglée et le moteur commun.
   *
   * Les appels de création de paiement ne sont pas rejoués sur un autre
   * fournisseur par défaut : le service transmet la connexion retenue et
   * `RouteExecutor` l’utilise comme route exacte.
   *
   * @param input Données serveur de la collecte, jamais directement le DTO HTTP.
   * @returns Résultat normalisé, métadonnées nettoyées et identité de route.
   */
  collect(input: CollectPaymentInput): Promise<ExecuteResult> {
    return this.routeExecutor.execute({
      capability: 'payment.collect',
      organizationId: input.organizationId,
      countryCode: input.countryCode,
      preferredConnectionId: input.connectionId,
      payload: input.payload,
      relatedObject: input.relatedObject,
      correlationId: input.correlationId,
      skipSubscriptionCheck: true,
    });
  }

  /**
   * Vérifie le paiement en consultant le fournisseur via la route d’origine.
   *
   * L’exécution épingle la connexion enregistrée sur la charge et saute le
   * paywall uniquement parce que la vérification d’une transaction déjà créée
   * est une opération serveur de réconciliation.
   *
   * @param input Identité de la charge et référence externe à vérifier.
   * @returns Résultat normalisé obtenu par `RouteExecutor`.
   */
  verifyStatus(input: VerifyPaymentStatusInput): Promise<ExecuteResult> {
    return this.routeExecutor.execute({
      capability: 'payment.status',
      organizationId: input.organizationId,
      preferredConnectionId: input.connectionId,
      payload: { providerReference: input.providerReference },
      relatedObject: input.relatedObject,
      correlationId: input.correlationId,
      skipSubscriptionCheck: true,
    });
  }

  /**
   * Vérifie la signature webhook avec l’adaptateur identifié par le fournisseur.
   *
   * L’adaptateur résout lui-même le secret Vault associé au contexte; aucune
   * valeur secrète ne transite dans le service ni dans un DTO HTTP.
   *
   * @param providerCode Code du fournisseur de la charge corrélée.
   * @param rawBody Octets exacts reçus par le serveur.
   * @param headers En-têtes HTTP bruts.
   * @param context Connexion et contexte serveur issus du dépôt.
   * @returns Vrai si une extension webhook existe et valide la signature.
   * @throws Error si l’adaptateur n’est pas enregistré.
   */
  async verifyWebhook(
    providerCode: string,
    rawBody: Buffer,
    headers: Readonly<Record<string, string | string[] | undefined>>,
    context: IntegrationContext,
  ): Promise<boolean> {
    const adapter = this.adapters.find(
      (candidate) => candidate.providerCode === providerCode,
    );
    if (!adapter) throw new Error('payment_provider_adapter_not_registered');
    return adapter.verifyWebhook
      ? adapter.verifyWebhook(rawBody, headers, context)
      : false;
  }

  /**
   * Écrit une trace entrante minimisée via la ressource `exchanges`.
   *
   * Les événements entrants sont consignés après que le contrôleur a corrélé
   * une charge. Seuls les identifiants, le type d’événement et le résultat de
   * vérification sont stockés; ni les en-têtes complets ni le corps ne sont
   * copiés. L’échec d’audit ne masque pas l’issue du traitement de paiement.
   *
   * @param input Fournisseur, charge, corrélation et résultat du webhook.
   */
  async recordWebhookExchange(input: {
    providerCode: string;
    connectionId: string;
    correlationId: string;
    chargeId: string;
    eventId: string;
    eventType: string;
    signatureVerified: boolean;
    errorCode?: string | null;
  }): Promise<void> {
    try {
      await this.exchanges.create({
        connectionId: input.connectionId,
        direction: 'inbound',
        operation: 'payment.webhook',
        correlationId: input.correlationId,
        relatedObject: {
          type: 'integration_subscription_charge',
          id: input.chargeId,
        },
        requestMeta: {
          provider: input.providerCode,
          provider_event_id: input.eventId.slice(0, 120),
          event_type: input.eventType.slice(0, 120),
        },
        responseMeta: { signature_verified: input.signatureVerified },
        httpStatus: null,
        errorCode: input.errorCode ?? null,
        durationMs: 0,
        capabilityCode: 'payment.status',
        routeStep: null,
        attemptNo: 1,
        fallbackReason: null,
      });
    } catch (error) {
      this.logger.warn(
        `Webhook audit log échoué (correlation=${input.correlationId}) : ${
          error instanceof Error ? error.message : 'erreur inconnue'
        }`,
      );
    }
  }

  /**
   * Normalise un webhook connu sans conserver son corps brut.
   *
   * Les fournisseurs non encore dotés d’un mapper vérifié échouent
   * explicitement au lieu d’interpréter un payload inconnu comme une preuve.
   *
   * @param providerCode Fournisseur déterminé depuis la charge, non depuis le corps.
   * @param body JSON non fiable déjà analysé.
   * @param rawBody Octets exacts, utilisés pour l’empreinte d’idempotence.
   * @returns Événement de paiement normalisé.
   */
  mapWebhook(
    providerCode: string,
    body: unknown,
    rawBody: Buffer,
  ): PaymentWebhookEvent {
    return mapPaymentWebhook(providerCode, body, rawBody);
  }
}
