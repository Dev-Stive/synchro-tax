/**
 * Dépôt des commandes de souscription et de leurs charges.
 *
 * L’organisation est toujours passée depuis le contexte authentifié. Les
 * prix sont lus du plan par le trigger SQL et copiés dans un snapshot; le
 * client ne peut ni choisir le montant ni la devise. Les références Vault
 * ne quittent jamais ce dépôt.
 */
import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  PaymentStatus,
  PaymentWebhookEvent,
} from '../../../integrations/payment-gateway/payment-gateway.mapper.js';
import type { SelectedIntegrationRoute } from '../../../integrations/route-executor.js';

/** Configuration minimale de la route de paiement retenue en base. */
export interface PaymentGatewayConfiguration {
  /** Code de fournisseur de l’annuaire d’intégrations. */
  providerCode: string;
  /** UUID du fournisseur d’intégration retenu. */
  integrationProviderId: string;
  /** UUID du connecteur de paiement `payment_providers`. */
  paymentProviderId: string;
  /** UUID de la connexion exacte, sans secret déchiffré. */
  connectionId: string;
  /** Code stable de la connexion. */
  connectionCode: string;
  /** Environnement déclaré par la connexion. */
  environment: 'sandbox' | 'production';
  /** URL de base HTTPS configurée sur la connexion. */
  baseUrl: string;
  /** Référence opaque Vault, résolue uniquement par l’adaptateur. */
  secretReference: string;
}

/** Charge nouvellement créée, avant l’appel réseau au prestataire. */
export interface CreatedSubscriptionCharge {
  /** Identifiant interne de la charge. */
  id: string;
  /** Référence marchande générée par le serveur. */
  internalReference: string;
  /** Montant exact en décimal textuel. */
  amount: string;
  /** Devise ISO 4217 figée avec la charge. */
  currency: string;
  /** Périodicité figée avec la charge. */
  billingInterval: 'one_time' | 'monthly' | 'annual' | 'usage';
  /** État actuel; les appels répétés n’initient pas une seconde charge. */
  status: string;
  /** URL hébergée déjà renvoyée, ou null avant la réponse du prestataire. */
  checkoutUrl: string | null;
}

/** Informations minimales d’une charge publique pour vérifier un webhook. */
export interface SubscriptionChargeWebhookContext {
  /** UUID de charge. */
  chargeId: string;
  /** UUID de l’organisation propriétaire. */
  organizationId: string;
  /** UUID de la souscription parente. */
  subscriptionId: string;
  /** UUID du connecteur de paiement. */
  paymentProviderId: string;
  /** Référence marchande générée par le serveur. */
  internalReference: string;
  /** Référence de paiement du prestataire déjà liée, si connue. */
  providerReference: string | null;
  /** Montant enregistré à la création. */
  amount: string;
  /** Devise enregistrée à la création. */
  currency: string;
  /** État actuel de la charge. */
  chargeStatus: string;
  /** État actuel de la souscription. */
  subscriptionStatus: string;
  /** UUID de la connexion ayant initié la charge. */
  connectionId: string;
  /** Code stable de la connexion. */
  connectionCode: string;
  /** Code du fournisseur dont la charge a utilisé la connexion. */
  providerCode: string;
  /** Environnement de la connexion d’origine. */
  environment: 'sandbox' | 'production';
  /** URL de base HTTPS, ou null si la connexion a été mal configurée ensuite. */
  baseUrl: string | null;
  /** Référence Vault opaque, ou null si elle a été supprimée. */
  secretReference: string | null;
  /** Autorisation actuelle de contacter le prestataire. */
  accessConfirmed: boolean;
}

/** Résultat idempotent du traitement d’un webhook vérifié. */
export interface ProcessedSubscriptionChargeEvent {
  /** Événement déjà reçu et traité. */
  duplicate: boolean;
  /** Nouvel état enregistré sur la charge, ou l’état antérieur en doublon. */
  status: string;
}

/** Résultat du démarrage de paiement, ou absence de charge pour un plan gratuit. */
export type SubscriptionChargeSetup =
  | {
      charge: CreatedSubscriptionCharge;
      configuration: PaymentGatewayConfiguration | null;
    }
  | { charge: null; configuration: null };

/** Adaptateur SQL des mutations de souscription et de leurs charges. */
@Injectable()
export class IntegrationSubscriptionLifecycleRepository extends SqlRepository {
  /**
   * @param runner Exécuteur transactionnel partagé appliquant la RLS tenant.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Crée une demande à partir d’un plan actif du fournisseur.
   *
   * Les offres gratuites sont activées immédiatement; les offres payantes
   * restent `pending` jusqu’à la confirmation du paiement.
   *
   * @param ctx Contexte authentifié utilisé par les policies RLS.
   * @param organizationId Organisation active dérivée de la session.
   * @param planId Identifiant du plan demandé.
   * @returns UUID de la souscription créée.
   * @throws NotFoundException si le plan n’existe pas ou est inactif.
   */
  async createPending(
    ctx: TenantContext,
    organizationId: string,
    planId: string,
  ): Promise<string> {
    return this.withTenant(ctx, async (query) => {
      const { rows: plans } = await query.query<{
        providerId: string;
        priceAmount: string;
        trialDays: number;
      }>(
        `SELECT provider_id AS "providerId",
                price_amount::text AS "priceAmount",
                trial_days AS "trialDays"
           FROM integration_plans
          WHERE id = $1::uuid
            AND is_active = true`,
        [planId],
      );
      const plan = plans[0];
      if (!plan) {
        throw new NotFoundException(
          'Plan d’intégration introuvable ou inactif.',
        );
      }
      if (plan.trialDays > 0) {
        throw new ConflictException(
          'Les périodes d’essai nécessitent un échéancier de facturation qui n’est pas encore activé.',
        );
      }

      await query.query(
        `UPDATE integration_subscriptions
            SET status = 'expired'
          WHERE organization_id = $1::uuid
            AND provider_id = $2::uuid
            AND status IN ('active','trialing')
            AND current_period_end IS NOT NULL
            AND current_period_end <= now()`,
        [organizationId, plan.providerId],
      );

      const { rows } = await query.query<{ id: string }>(
        `INSERT INTO integration_subscriptions
           (organization_id, provider_id, plan_id, status, activated_at)
         VALUES (
           $1::uuid,
           $2::uuid,
           $3::uuid,
           CASE WHEN $4::numeric = 0 THEN 'active' ELSE 'pending' END,
           CASE WHEN $4::numeric = 0 THEN now() ELSE NULL END
         )
         RETURNING id`,
        [organizationId, plan.providerId, planId, plan.priceAmount],
      );
      const subscription = rows[0];
      if (!subscription) {
        throw new ServiceUnavailableException(
          'La demande de souscription n’a pas pu être enregistrée.',
        );
      }
      return subscription.id;
    });
  }

  /**
   * Remplace le plan d’une souscription pending avant tout checkout ouvert.
   *
   * Le trigger SQL copie alors le nouveau prix courant depuis le catalogue;
   * toute charge déjà commencée rend le changement interdit.
   *
   * @param ctx Contexte authentifié utilisé par les policies RLS.
   * @param organizationId Organisation active dérivée de la session.
   * @param subscriptionId Souscription à modifier.
   * @param planId Nouveau plan actif du même fournisseur.
   * @returns `true` si la ligne a été modifiée.
   * @throws NotFoundException si la souscription ou le plan n’est pas visible.
   * @throws ConflictException si la souscription n’est plus modifiable.
   */
  async updatePendingPlan(
    ctx: TenantContext,
    organizationId: string,
    subscriptionId: string,
    planId: string,
  ): Promise<boolean> {
    return this.withTenant(ctx, async (query) => {
      const { rows } = await query.query<{ id: string }>(
        `UPDATE integration_subscriptions s
            SET plan_id = $1::uuid
          WHERE s.id = $2::uuid
            AND s.organization_id = $3::uuid
            AND s.status = 'pending'
            AND EXISTS (
              SELECT 1
                FROM integration_plans p
               WHERE p.id = $1::uuid
                 AND p.provider_id = s.provider_id
                 AND p.is_active
            )
            AND NOT EXISTS (
              SELECT 1
                FROM integration_subscription_charges c
               WHERE c.subscription_id = s.id
            )
          RETURNING s.id`,
        [planId, subscriptionId, organizationId],
      );
      if (rows[0]) return true;

      const { rows: existing } = await query.query<{ id: string }>(
        `SELECT id
           FROM integration_subscriptions
          WHERE id = $1::uuid
            AND organization_id = $2::uuid`,
        [subscriptionId, organizationId],
      );
      if (!existing[0]) {
        throw new NotFoundException('Souscription d’intégration introuvable.');
      }
      const { rows: plan } = await query.query<{ id: string }>(
        `SELECT id FROM integration_plans WHERE id = $1::uuid AND is_active`,
        [planId],
      );
      if (!plan[0]) {
        throw new NotFoundException(
          'Plan d’intégration introuvable ou inactif.',
        );
      }
      throw new ConflictException(
        'Le plan ne peut être modifié qu’avant le démarrage du paiement.',
      );
    });
  }

  /**
   * Annule immédiatement une souscription et neutralise ses charges en cours.
   *
   * Une confirmation de paiement arrivée après l’annulation sera marquée
   * `refund_required` par le webhook et ne réactivera jamais l’accès.
   *
   * @param ctx Contexte authentifié utilisé par les policies RLS.
   * @param organizationId Organisation active dérivée de la session.
   * @param subscriptionId Souscription à annuler.
   * @returns `true` si l’annulation a été enregistrée.
   * @throws NotFoundException si la souscription n’appartient pas au tenant.
   * @throws ConflictException si elle est déjà terminale.
   */
  async cancel(
    ctx: TenantContext,
    organizationId: string,
    subscriptionId: string,
  ): Promise<boolean> {
    return this.withTenant(ctx, async (query) => {
      const { rows } = await query.query<{ id: string }>(
        `UPDATE integration_subscriptions
            SET status = 'cancelled',
                cancelled_at = now()
          WHERE id = $1::uuid
            AND organization_id = $2::uuid
            AND status IN ('pending','active','suspended')
          RETURNING id`,
        [subscriptionId, organizationId],
      );
      if (!rows[0]) {
        const { rows: existing } = await query.query<{ status: string }>(
          `SELECT status
             FROM integration_subscriptions
            WHERE id = $1::uuid
              AND organization_id = $2::uuid`,
          [subscriptionId, organizationId],
        );
        if (!existing[0]) {
          throw new NotFoundException(
            'Souscription d’intégration introuvable.',
          );
        }
        throw new ConflictException(
          'La souscription est déjà terminée et ne peut pas être annulée.',
        );
      }

      await query.query(
        `UPDATE integration_subscription_charges
            SET status = 'cancelled',
                status_reason = 'subscription_cancelled'
          WHERE subscription_id = $1::uuid
            AND organization_id = $2::uuid
            AND status IN ('created','pending')`,
        [subscriptionId, organizationId],
      );
      return true;
    });
  }

  /**
   * Retourne un checkout idempotent déjà prêt sans nécessiter que sa route
   * demeure active, ou refuse une seconde charge concurrente.
   *
   * Cette lecture courte évite de solliciter un fournisseur pour un retry
   * HTTP qui doit simplement renvoyer l’URL déjà créée. `createCharge` répète
   * ensuite le contrôle sous verrou afin de protéger les appels concurrents.
   *
   * @param ctx Contexte authentifié utilisé par les policies RLS.
   * @param organizationId Organisation active dérivée de la session.
   * @param subscriptionId Souscription concernée.
   * @param idempotencyKey Clé du header `Idempotency-Key`.
   * @returns Charge pending déjà associée à cette même clé, sinon null.
   * @throws ConflictException si une autre charge est déjà ouverte.
   */
  async findReusableCheckout(
    ctx: TenantContext,
    organizationId: string,
    subscriptionId: string,
    idempotencyKey: string,
  ): Promise<CreatedSubscriptionCharge | null> {
    const charge = await this.queryOne<
      CreatedSubscriptionCharge & { idempotencyMatches: boolean }
    >(
      ctx,
      `SELECT id,
              internal_reference AS "internalReference",
              amount::text AS amount,
              currency AS currency,
              billing_interval AS "billingInterval",
              status,
              checkout_url AS "checkoutUrl",
              idempotency_key = $3 AS "idempotencyMatches"
         FROM integration_subscription_charges
        WHERE subscription_id = $1::uuid
          AND organization_id = $2::uuid
          AND status IN ('created','pending')
        ORDER BY requested_at DESC
        LIMIT 1`,
      [subscriptionId, organizationId, idempotencyKey],
    );
    if (!charge) return null;
    if (
      charge.idempotencyMatches &&
      charge.status === 'pending' &&
      charge.checkoutUrl
    ) {
      return charge;
    }
    throw new ConflictException(
      'Un paiement est déjà en cours pour cette souscription.',
    );
  }

  /**
   * Vérifie qu’une souscription pending est payante avant de résoudre une
   * route externe. Les plans gratuits ne nécessitent aucune connexion.
   *
   * @param ctx Contexte authentifié utilisé par les policies RLS.
   * @param organizationId Organisation active dérivée de la session.
   * @param subscriptionId Souscription concernée.
   * @returns Vrai si le snapshot de prix est strictement supérieur à zéro.
   * @throws NotFoundException si la souscription n’est pas visible.
   * @throws ConflictException si la souscription ne peut pas être payée.
   */
  async requiresPayment(
    ctx: TenantContext,
    organizationId: string,
    subscriptionId: string,
  ): Promise<boolean> {
    const subscription = await this.queryOne<{
      status: string;
      priceAmount: string;
    }>(
      ctx,
      `SELECT status, price_amount_snapshot::text AS "priceAmount"
         FROM integration_subscriptions
        WHERE id = $1::uuid
          AND organization_id = $2::uuid`,
      [subscriptionId, organizationId],
    );
    if (!subscription) {
      throw new NotFoundException('Souscription d’intégration introuvable.');
    }
    if (subscription.status !== 'pending') {
      throw new ConflictException(
        'Seule une souscription en attente peut démarrer un paiement.',
      );
    }
    return Number(subscription.priceAmount) > 0;
  }

  /**
   * Réserve une charge avec le prix figé, sans encore contacter le prestataire.
   *
   * @param ctx Contexte authentifié utilisé par les policies RLS.
   * @param organizationId Organisation active dérivée de la session.
   * @param subscriptionId Souscription pending à régler.
   * @param userId Utilisateur authentifié qui initie le paiement.
   * @param idempotencyKey Clé du header `Idempotency-Key`.
   * @param internalReference Référence marchande générée côté serveur.
   * @returns Charge et configuration autorisée, ou null pour un plan gratuit.
   * @throws NotFoundException si la souscription n’est pas visible.
   * @throws ConflictException si elle n’est plus pending.
   * @throws ServiceUnavailableException si la route retenue n’est plus autorisée.
   */
  async createCharge(
    ctx: TenantContext,
    organizationId: string,
    subscriptionId: string,
    userId: string,
    idempotencyKey: string,
    internalReference: string,
    selectedRoute: SelectedIntegrationRoute,
  ): Promise<SubscriptionChargeSetup> {
    return this.withTenant(ctx, async (query) => {
      const { rows: subscriptions } = await query.query<{
        id: string;
        status: string;
        priceAmount: string;
        priceCurrency: string;
        billingInterval: CreatedSubscriptionCharge['billingInterval'];
      }>(
        `SELECT id,
                status,
                price_amount_snapshot::text AS "priceAmount",
                price_currency_snapshot AS "priceCurrency",
                billing_interval_snapshot AS "billingInterval"
           FROM integration_subscriptions
          WHERE id = $1::uuid
            AND organization_id = $2::uuid
          FOR UPDATE`,
        [subscriptionId, organizationId],
      );
      const subscription = subscriptions[0];
      if (!subscription) {
        throw new NotFoundException('Souscription d’intégration introuvable.');
      }
      if (subscription.status !== 'pending') {
        throw new ConflictException(
          'Seule une souscription en attente peut démarrer un paiement.',
        );
      }
      if (Number(subscription.priceAmount) === 0) {
        return { charge: null, configuration: null };
      }

      const { rows: openCharges } =
        await query.query<CreatedSubscriptionCharge>(
          `SELECT id,
                  internal_reference AS "internalReference",
                  amount::text AS amount,
                  currency AS currency,
                  billing_interval AS "billingInterval",
                  status,
                  checkout_url AS "checkoutUrl"
             FROM integration_subscription_charges
            WHERE subscription_id = $1::uuid
              AND organization_id = $2::uuid
              AND status IN ('created','pending')
            ORDER BY requested_at DESC
            LIMIT 1`,
          [subscriptionId, organizationId],
        );
      const openCharge = openCharges[0];
      if (openCharge) {
        const { rows: keyMatches } = await query.query<{ matches: boolean }>(
          `SELECT idempotency_key = $2 AS matches
             FROM integration_subscription_charges
            WHERE id = $1::uuid`,
          [openCharge.id, idempotencyKey],
        );
        if (
          keyMatches[0]?.matches &&
          openCharge.status === 'pending' &&
          openCharge.checkoutUrl
        ) {
          return { charge: openCharge, configuration: null };
        }
        throw new ConflictException(
          'Un paiement est déjà en cours pour cette souscription.',
        );
      }

      const { rows: configurations } =
        await query.query<PaymentGatewayConfiguration>(
          `SELECT p.code AS "providerCode",
                  p.id AS "integrationProviderId",
                  pp.id AS "paymentProviderId",
                  c.id AS "connectionId",
                  c.code AS "connectionCode",
                  c.environment::text AS environment,
                  c.base_url AS "baseUrl",
                  c.secret_reference AS "secretReference"
             FROM payment_providers pp
             JOIN integration_providers p
               ON p.id = pp.integration_provider_id
             JOIN integration_connections c
               ON c.provider_id = p.id
            WHERE pp.code = $1
              AND pp.is_enabled
              AND p.code = $1
              AND p.id = $2::uuid
              AND c.id = $3::uuid
              AND c.environment = $4::integration_environment
              AND c.is_enabled
              AND c.access_confirmed
              AND c.secret_reference IS NOT NULL
              AND c.base_url IS NOT NULL
            LIMIT 1`,
          [
            selectedRoute.providerCode,
            selectedRoute.providerId,
            selectedRoute.connectionId,
            selectedRoute.environment,
          ],
        );
      const configuration = configurations[0];
      if (!configuration) {
        throw new ServiceUnavailableException({
          type: 'https://guc.cm/errors/payment-provider-unavailable',
          title: 'Paiement indisponible',
          status: 503,
          detail:
            'Le fournisseur retenu ne possède plus de connexion autorisée.',
          code: 'integrations.subscription.payment_route_unavailable',
        });
      }

      const { rows: charges } = await query.query<CreatedSubscriptionCharge>(
        `INSERT INTO integration_subscription_charges
           (organization_id, subscription_id, payment_provider_id,
            integration_connection_id,
            internal_reference, idempotency_key, amount, currency,
            billing_interval, payment_method, requested_by)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7::numeric,
                   $8::char(3), $9, 'mobile_money', $10::uuid)
         RETURNING id,
                   internal_reference AS "internalReference",
                   amount::text AS amount,
                   currency AS currency,
                   billing_interval AS "billingInterval",
                   status,
                   checkout_url AS "checkoutUrl"`,
        [
          organizationId,
          subscriptionId,
          configuration.paymentProviderId,
          configuration.connectionId,
          internalReference,
          idempotencyKey,
          subscription.priceAmount,
          subscription.priceCurrency,
          subscription.billingInterval,
          userId,
        ],
      );
      const charge = charges[0];
      if (!charge) {
        throw new ServiceUnavailableException(
          'La charge de souscription n’a pas pu être préparée.',
        );
      }
      return { charge, configuration };
    });
  }

  /**
   * Enregistre l’URL hébergée et la référence reçues du prestataire.
   *
   * @param ctx Contexte authentifié utilisé par les policies RLS.
   * @param organizationId Organisation propriétaire de la charge.
   * @param chargeId Charge créée par le serveur.
   * @param providerReference Référence distante non vide.
   * @param checkoutUrl URL HTTPS retournée par le prestataire.
   * @returns `true` si la charge a été mise en attente.
   * @throws ConflictException si la charge n’est plus dans l’état initial.
   */
  async markChargePending(
    ctx: TenantContext,
    organizationId: string,
    chargeId: string,
    providerReference: string,
    checkoutUrl: string,
  ): Promise<boolean> {
    const updated = await this.execute(
      ctx,
      `UPDATE integration_subscription_charges
          SET status = 'pending',
              provider_reference = $1,
              checkout_url = $2,
              expires_at = now() + interval '30 minutes'
        WHERE id = $3::uuid
          AND organization_id = $4::uuid
          AND status = 'created'`,
      [providerReference, checkoutUrl, chargeId, organizationId],
    );
    if (updated === 1) return true;
    throw new ConflictException(
      'La charge a changé pendant l’initialisation du paiement.',
    );
  }

  /**
   * Marque comme échouée une charge dont l’initialisation distante a échoué.
   *
   * @param ctx Contexte authentifié utilisé par les policies RLS.
   * @param organizationId Organisation propriétaire de la charge.
   * @param chargeId Charge créée par le serveur.
   * @param reason Code stable sans message distant ni donnée personnelle.
   */
  async markChargeFailed(
    ctx: TenantContext,
    organizationId: string,
    chargeId: string,
    reason: string,
  ): Promise<void> {
    await this.execute(
      ctx,
      `UPDATE integration_subscription_charges
          SET status = 'failed',
              status_reason = $1,
              failed_at = now()
        WHERE id = $2::uuid
          AND organization_id = $3::uuid
          AND status = 'created'`,
      [reason, chargeId, organizationId],
    );
  }

  /**
   * Trouve une charge uniquement pour corréler un webhook public signé.
   *
   * @param reference Référence fournisseur ou référence marchande.
   * @returns Charge et configuration minimales, ou null.
   */
  findChargeForWebhook(
    reference: string,
  ): Promise<SubscriptionChargeWebhookContext | null> {
    return this.queryOneAsSystem<SubscriptionChargeWebhookContext>(
      `SELECT c.id AS "chargeId",
              c.organization_id AS "organizationId",
              c.subscription_id AS "subscriptionId",
              c.payment_provider_id AS "paymentProviderId",
              c.internal_reference AS "internalReference",
              c.provider_reference AS "providerReference",
              c.amount::text AS amount,
              c.currency AS currency,
              c.status AS "chargeStatus",
              s.status AS "subscriptionStatus",
              connection.id AS "connectionId",
              connection.code AS "connectionCode",
              provider.code AS "providerCode",
              connection.environment::text AS environment,
              connection.base_url AS "baseUrl",
              connection.secret_reference AS "secretReference",
              connection.access_confirmed AS "accessConfirmed"
         FROM integration_subscription_charges c
         JOIN integration_subscriptions s
           ON s.id = c.subscription_id
          AND s.organization_id = c.organization_id
         JOIN payment_providers pp
           ON pp.id = c.payment_provider_id
         JOIN integration_providers provider
           ON provider.id = pp.integration_provider_id
         JOIN integration_connections connection
           ON connection.id = c.integration_connection_id
          AND connection.provider_id = provider.id
        WHERE (c.provider_reference = $1 OR c.internal_reference = $1)
        LIMIT 1`,
      [reference],
    );
  }

  /**
   * Persiste un événement signé et applique uniquement une transition vérifiée.
   *
   * L’appelant doit avoir validé la signature puis interrogé le fournisseur; les
   * valeurs de la transaction sont tout de même recontrôlées contre la charge
   * et l’URL interne avant toute activation.
   *
   * @param charge Contexte chargé par référence côté système.
   * @param event Événement normalisé et minimisé.
   * @param verifiedStatus Statut obtenu par interrogation via le gateway.
   * @returns État résultant, avec indication d’un rejeu idempotent.
   * @throws ConflictException si les montants, devises ou statuts divergent.
   */
  async processVerifiedWebhook(
    charge: SubscriptionChargeWebhookContext,
    event: PaymentWebhookEvent,
    verifiedStatus: PaymentStatus,
  ): Promise<ProcessedSubscriptionChargeEvent> {
    if (
      normalizeAmount(event.payment.amount) !==
        normalizeAmount(charge.amount) ||
      event.payment.currency !== charge.currency ||
      event.payment.reference !==
        (charge.providerReference ?? charge.internalReference) ||
      event.payment.status !== verifiedStatus
    ) {
      throw new ConflictException(
        'Les données du webhook ne correspondent pas au statut distant vérifié.',
      );
    }

    return this.runner.runAsSystem(async (query) => {
      const { rows: inserted } = await query.query<{ id: string }>(
        `INSERT INTO integration_subscription_payment_events
           (charge_id, payment_provider_id, provider_event_id, event_type,
            reported_status, payload, signature_verified)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::jsonb, true)
         ON CONFLICT (payment_provider_id, provider_event_id) DO NOTHING
         RETURNING id::text AS id`,
        [
          charge.chargeId,
          charge.paymentProviderId,
          event.eventId,
          event.eventType,
          event.payment.status,
          JSON.stringify({
            reference: event.payment.reference,
            amount: event.payment.amount,
            currency: event.payment.currency,
            status: event.payment.status,
          }),
        ],
      );
      if (!inserted[0]) {
        return { duplicate: true, status: charge.chargeStatus };
      }

      const { rows: lockedCharges } = await query.query<{
        status: string;
        subscriptionStatus: string;
      }>(
        `SELECT c.status, s.status AS "subscriptionStatus"
           FROM integration_subscription_charges c
           JOIN integration_subscriptions s
             ON s.id = c.subscription_id
            AND s.organization_id = c.organization_id
          WHERE c.id = $1::uuid
          FOR UPDATE OF c, s`,
        [charge.chargeId],
      );
      const current = lockedCharges[0];
      if (!current) {
        throw new NotFoundException('Charge de souscription introuvable.');
      }

      const nowStatus = event.payment.status;
      let nextChargeStatus = current.status;
      if (nowStatus === 'succeeded') {
        nextChargeStatus =
          current.subscriptionStatus === 'pending'
            ? 'succeeded'
            : 'refund_required';
        await query.query(
          `UPDATE integration_subscription_charges
              SET status = $1,
                  provider_reference = COALESCE(provider_reference, $2),
                  confirmed_at = COALESCE(confirmed_at, now()),
                  status_reason = CASE
                    WHEN $1 = 'refund_required' THEN 'paid_after_cancellation'
                    ELSE NULL
                  END
            WHERE id = $3::uuid`,
          [nextChargeStatus, event.payment.reference, charge.chargeId],
        );
        if (
          nextChargeStatus === 'succeeded' &&
          current.subscriptionStatus === 'pending'
        ) {
          await query.query(
            `UPDATE integration_subscriptions
                SET status = 'active',
                    activated_at = now(),
                    current_period_end = CASE billing_interval_snapshot
                      WHEN 'monthly' THEN now() + interval '1 month'
                      WHEN 'annual' THEN now() + interval '1 year'
                      ELSE NULL
                    END
              WHERE id = $1::uuid
                AND organization_id = $2::uuid
                AND status = 'pending'`,
            [charge.subscriptionId, charge.organizationId],
          );
        }
      } else if (
        nowStatus === 'failed' &&
        ['created', 'pending'].includes(current.status)
      ) {
        nextChargeStatus = 'failed';
        await query.query(
          `UPDATE integration_subscription_charges
              SET status = 'failed', failed_at = COALESCE(failed_at, now()),
                  status_reason = 'provider_payment_failed'
            WHERE id = $1::uuid
              AND status IN ('created','pending')`,
          [charge.chargeId],
        );
      } else if (
        nowStatus === 'expired' &&
        ['created', 'pending'].includes(current.status)
      ) {
        nextChargeStatus = 'expired';
        await query.query(
          `UPDATE integration_subscription_charges
              SET status = 'expired',
                  expires_at = COALESCE(expires_at, now()),
                  status_reason = 'provider_payment_expired'
            WHERE id = $1::uuid
              AND status IN ('created','pending')`,
          [charge.chargeId],
        );
      } else if (nowStatus === 'refunded') {
        if (!['succeeded', 'refund_required'].includes(current.status)) {
          throw new ConflictException(
            'Le prestataire signale un remboursement sans paiement confirmé.',
          );
        }
        nextChargeStatus = 'refunded';
        await query.query(
          `UPDATE integration_subscription_charges
              SET status = 'refunded',
                  status_reason = 'provider_refund_confirmed'
            WHERE id = $1::uuid`,
          [charge.chargeId],
        );
        await query.query(
          `UPDATE integration_subscriptions
              SET status = 'cancelled',
                  cancelled_at = COALESCE(cancelled_at, now())
            WHERE id = $1::uuid
              AND organization_id = $2::uuid
              AND status IN ('pending','active','suspended')`,
          [charge.subscriptionId, charge.organizationId],
        );
      }

      await query.query(
        `UPDATE integration_subscription_payment_events
            SET processed_at = now()
          WHERE payment_provider_id = $1::uuid
            AND provider_event_id = $2`,
        [charge.paymentProviderId, event.eventId],
      );
      return { duplicate: false, status: nextChargeStatus };
    });
  }
}

/**
 * Normalise un montant à deux décimales pour une comparaison sans flottants.
 *
 * @param value Montant décimal déjà validé par le mapper.
 * @returns Représentation entière des centimes.
 */
function normalizeAmount(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}
