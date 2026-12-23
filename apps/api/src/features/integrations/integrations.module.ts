/**
 * Module NestJS des intégrations.
 *
 * Il regroupe l’exécuteur de routage, les adaptateurs externes enregistrés
 * et les ressources HTTP dont les contrats et les règles d’accès sont actifs :
 * fournisseurs, types de capacité, connexions, capacités, plans, routes,
 * santé, souscriptions et journaux en lecture seule.
 *
 * Les souscriptions sont consultables par l’organisation active et par les
 * administrateurs plateforme. Les commandes de paiement passent par la
 * passerelle centralisée; seuls les protocoles vérifiés peuvent y être actifs.
 *
 * Les ressources partagées utilisent les modules globaux de base de données
 * et les guards communs. Les adaptateurs d’envoi, de messagerie et de taux
 * de change sont fournis par leurs modules dédiés.
 */

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

// ════════════════════════════════════════════════════════════════════════════
// PHASE 3.5 — CROSS-CUTTING (toujours actif)
// ════════════════════════════════════════════════════════════════════════════
import { RouteExecutor } from '../../integrations/route-executor.js';

// ════════════════════════════════════════════════════════════════════════════
// PHASE 3.8 — TOKENS D'AGRÉGATION
// ════════════════════════════════════════════════════════════════════════════
import {
  INTEGRATION_ADAPTERS,
  type IntegrationAdapter,
} from '../../integrations/adapter.js';

// ── MODULE FX (fournit les 3 adaptateurs) ────────────────────────────
import { FxRatesProviderModule } from '../../integrations/fx-rates-provider/fx-rates-provider.module.js';
import { EmailGatewayModule } from '../../integrations/email-gateway/email-gateway.module.js';
import { SmsGatewayModule } from '../../integrations/sms-gateway/sms-gateway.module.js';
import { PaymentGatewayModule } from '../../integrations/payment-gateway/payment-gateway.module.js';
import { PaymentGatewayService } from '../../integrations/payment-gateway/payment-gateway.service.js';
import {
  MtnMomoPaymentAdapter,
  NotchPayAdapter,
  OrangeMoneyPaymentAdapter,
} from '../../integrations/payment-gateway/payment-gateway.client.js';
import { PaymentGatewayWebhookController } from '../../integrations/payment-gateway/payment-gateway.webhook.controller.js';
import { EmailWebhookController } from '../../integrations/email-gateway/email-gateway.webhook.controller.js';

// ── ADAPTERS FX (pour le token + le type) ────────────────────────────
import {
  BeacAdapter,
  EcbAdapter,
  OpenExchangeAdapter,
} from '../../integrations/fx-rates-provider/fx-rates-provider.client.js';

// ── ADAPTERS EMAIL (pour le token + le type) ────────────────────────
import {
  MailgunAdapter,
  ResendAdapter,
  SendGridAdapter,
} from '../../integrations/email-gateway/email-gateway.client.js';

// ── ADAPTERS SMS  ──────────────────────────────────────────────
import {
  AfricasTalkingAdapter,
  OrangeSmsAdapter,
  TwilioAdapter,
} from '../../integrations/sms-gateway/sms-gateway.client.js';

// ── SEND EMAIL/SMS SERVICES (existants) ────────────────────────────
import { EmailGatewayService } from '../../integrations/email-gateway/email-gateway.service.js';
import { SmsGatewayService } from '../../integrations/sms-gateway/sms-gateway.service.js';

// ── FX SERVICE ───────────────────────────────────────────
import { FxRatesProviderService } from '../../integrations/fx-rates-provider/fx-rates-provider.service.js';

// Ressources plateforme activées : catalogue, fournisseurs, connexions, capacités et plans.
import { CapabilityTypesController } from './capability-types/capability-types.controller.js';
import { CapabilityTypesRepository } from './capability-types/capability-types.repository.js';
import { CapabilityTypesService } from './capability-types/capability-types.service.js';
import { CapabilitiesController } from './capabilities/capabilities.controller.js';
import { CapabilitiesRepository } from './capabilities/capabilities.repository.js';
import { CapabilitiesService } from './capabilities/capabilities.service.js';
import { ConnectionsController } from './connections/connections.controller.js';
import { ConnectionsRepository } from './connections/connections.repository.js';
import { ConnectionsService } from './connections/connections.service.js';
import { PlansController } from './plans/plans.controller.js';
import { PlansRepository } from './plans/plans.repository.js';
import { PlansService } from './plans/plans.service.js';
import { ProvidersController } from './providers/providers.controller.js';
import { ProvidersRepository } from './providers/providers.repository.js';
import { ProvidersService } from './providers/providers.service.js';
import { IntegrationHealthController } from './health/health.controller.js';
import { IntegrationHealthRepository } from './health/health.repository.js';
import { IntegrationHealthService } from './health/health.service.js';
import { ExchangesController } from './exchanges/exchanges.controller.js';
import { ExchangesRepository } from './exchanges/exchanges.repository.js';
import { ExchangesService } from './exchanges/exchanges.service.js';
import { InboundEventsController } from './inbound-events/inbound-events.controller.js';
import { InboundEventsRepository } from './inbound-events/inbound-events.repository.js';
import { InboundEventsService } from './inbound-events/inbound-events.service.js';
import {
  OrganizationIntegrationRoutesController,
  PlatformIntegrationRoutesController,
} from './routes/routes.controller.js';
import { IntegrationRoutesRepository } from './routes/routes.repository.js';
import { IntegrationRoutesService } from './routes/routes.service.js';
import { PlatformIntegrationSubscriptionsController } from './subscriptions/platform.controller.js';
import { SubscriptionsController } from './subscriptions/subscriptions.controller.js';
import { IntegrationSubscriptionsRepository } from './subscriptions/subscriptions.repository.js';
import { IntegrationSubscriptionsService } from './subscriptions/subscriptions.service.js';
import { IntegrationSubscriptionLifecycleRepository } from './subscriptions/subscriptions-lifecycle.repository.js';
import { IntegrationSubscriptionLifecycleUseCase } from './subscriptions/subscriptions-lifecycle.use-case.js';
/**
 * Assemble les contrôleurs, services, dépôts et adaptateurs de la feature
 * Intégrations.
 *
 * Les ressources HTTP plateforme sont protégées par leur rôle et permission;
 * les routes organisationnelles utilisent l’organisation authentifiée du
 * contexte. Les états de santé et les journaux sont en lecture seule; le
 * paiement de souscription exige une route plateforme explicitement active.
 *
 * Le module exporte `RouteExecutor` pour les workflows métier qui appellent
 * les fournisseurs externes. Le cycle de vie des souscriptions est
 * orchestré séparément et n’active l’accès qu’après confirmation serveur.
 */
@Module({
  imports: [
    // ══════════════════════════════════════════════════════════════════════
    // CONFIGURATION (les adaptateurs lisent leur config via ConfigService)
    // ══════════════════════════════════════════════════════════════════════
    ConfigModule,

    // Les adaptateurs de paiement, y compris les placeholders non vérifiés,
    // sont fournis ensemble par la passerelle centralisée.
    PaymentGatewayModule,
    SmsGatewayModule,
    EmailGatewayModule,
    FxRatesProviderModule,
  ],

  controllers: [
    /**
     * Le webhook doit vivre dans ce module : `INTEGRATION_ADAPTERS`
     * est fourni ici et sert à vérifier les signatures SendGrid/Mailgun.
     */
    EmailWebhookController,
    PaymentGatewayWebhookController,

    // Référentiel global en lecture seule, conformément aux privilèges SQL.
    CapabilityTypesController,

    // Ressources plateforme avec contrats, permissions et tests ciblés.
    ProvidersController,
    ConnectionsController,
    CapabilitiesController,
    PlansController,
    PlatformIntegrationRoutesController,
    OrganizationIntegrationRoutesController,
    PlatformIntegrationSubscriptionsController,
    SubscriptionsController,

    // Santé calculée et exposée en lecture seule aux administrateurs plateforme.
    IntegrationHealthController,

    // Journaux append-only consultables uniquement par la plateforme.
    ExchangesController,
    InboundEventsController,
  ],

  providers: [
    // ══════════════════════════════════════════════════════════════════════
    // PHASE 3.5 — CROSS-CUTTING (toujours actif)
    // ══════════════════════════════════════════════════════════════════════
    /**
     * Exécuteur central des routes d’intégration.
     *
     * Le token facultatif `INTEGRATION_ADAPTERS` lui transmet les
     * adaptateurs fournis par les modules actifs; un tableau vide reste
     * accepté pour les environnements où aucun adaptateur n’est configuré.
     */
    RouteExecutor,

    CapabilityTypesRepository,
    CapabilityTypesService,
    ProvidersRepository,
    ProvidersService,
    ConnectionsRepository,
    ConnectionsService,
    CapabilitiesRepository,
    CapabilitiesService,
    PlansRepository,
    PlansService,
    IntegrationHealthRepository,
    IntegrationHealthService,
    ExchangesRepository,
    ExchangesService,
    InboundEventsRepository,
    InboundEventsService,
    IntegrationRoutesRepository,
    IntegrationRoutesService,
    IntegrationSubscriptionsRepository,
    IntegrationSubscriptionsService,
    IntegrationSubscriptionLifecycleRepository,
    IntegrationSubscriptionLifecycleUseCase,
    PaymentGatewayService,

    // ══════════════════════════════════════════════════════════════════════
    // PHASE 3.8 — Agrégateur INTEGRATION_ADAPTERS
    // ══════════════════════════════════════════════════════════════════════
    /**
     * Regroupe les adaptateurs de paiement, de taux de change, de messagerie
     * électronique et de SMS en un seul tableau destiné à `RouteExecutor`.
     *
     * Les paramètres d’injection et le tableau retourné doivent rester
     * synchronisés; les adaptateurs de paiement proviennent tous du module
     * `PaymentGatewayModule`.
     */
    {
      provide: INTEGRATION_ADAPTERS,
      useFactory: (
        notch: NotchPayAdapter,
        mtn: MtnMomoPaymentAdapter,
        orangeMoney: OrangeMoneyPaymentAdapter,
        //     dgi: CmDgiAtomAdapter,
        //     sms: SmsGatewayAdapter,
        //     whatsapp: WhatsappGatewayAdapter,

        // FX
        ecb: EcbAdapter,
        oex: OpenExchangeAdapter,
        beac: BeacAdapter,
        // Email
        sendGrid: SendGridAdapter,
        resend: ResendAdapter,
        mailgun: MailgunAdapter,
        // SMS
        at: AfricasTalkingAdapter,
        twilio: TwilioAdapter,
        orangeSms: OrangeSmsAdapter,
      ): IntegrationAdapter[] => [
        notch,
        mtn,
        orangeMoney,
        //     dgi,
        //     sms,
        //     whatsapp,
        //     fx,
        ecb,
        oex,
        beac,
        sendGrid,
        resend,
        mailgun,
        at,
        twilio,
        orangeSms,
      ],
      inject: [
        NotchPayAdapter,
        MtnMomoPaymentAdapter,
        OrangeMoneyPaymentAdapter,
        //     CmDgiAtomAdapter,
        //     SmsGatewayAdapter,
        //     WhatsappGatewayAdapter,
        //     FxRatesProviderAdapter,
        EcbAdapter,
        OpenExchangeAdapter,
        BeacAdapter,
        SendGridAdapter,
        ResendAdapter,
        MailgunAdapter,
        AfricasTalkingAdapter,
        TwilioAdapter,
        OrangeSmsAdapter,
      ],
    },

    // ── Send services (NOUVEAU) ─────────────────────────────────
    // ⚠️ Dépendent de RouteExecutor (fourni ci-dessus) → pas de
    //    circular dependency. Les fichiers vivent dans
    //    integrations/email-gateway/ et integrations/sms-gateway/
    //    mais les providers sont enregistrés ICI (seul endroit où
    //    RouteExecutor est disponible).
    EmailGatewayService,
    SmsGatewayService,
    FxRatesProviderService,
  ],

  exports: [
    // ══════════════════════════════════════════════════════════════════════
    // EXPORTS (consommés par les workers Phase 3.7 et les features Phase 3.6)
    // ══════════════════════════════════════════════════════════════════════

    /**
     * Expose l’exécuteur central aux services métier et workers qui doivent
     * résoudre une route puis appeler un adaptateur d’intégration.
     *
     * Les appelants choisissent une capacité fonctionnelle; le moteur
     * applique les portées, l’état de santé, les priorités, les replis et
     * les adaptateurs enregistrés. La configuration des connexions et des
     * capacités reste administrée par les ressources HTTP dédiées.
     */
    RouteExecutor,

    // ⚠️ Export SendEmailService + SendSmsService (NOUVEAU) —
    //    accessibles à tout module qui importe IntegrationsModule
    //    (AuthModule, NotificationsModule, BillingModule…)
    EmailGatewayService,
    SmsGatewayService,
    FxRatesProviderService,
  ],
})
export class IntegrationsModule {}
