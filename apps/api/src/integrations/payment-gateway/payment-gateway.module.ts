/**
 * Registre des adaptateurs de paiement.
 *
 * Les adaptateurs dépendent uniquement de leurs contrats d’intégration et du
 * résolveur Vault. NotchPay, MTN MoMo et Orange Money partagent ce registre;
 * la sélection des connexions, les capacités et les routes restent
 * configurées en base et exécutées par `RouteExecutor`. MTN MoMo et Orange
 * Money sont des placeholders inertes tant que leurs protocoles et accès ne
 * sont pas vérifiés.
 */
import { Module } from '@nestjs/common';

import {
  MtnMomoPaymentAdapter,
  NotchPayAdapter,
  OrangeMoneyPaymentAdapter,
} from './payment-gateway.client.js';

/** Fournit les adaptateurs de paiement au registre central des intégrations. */
@Module({
  providers: [
    NotchPayAdapter,
    MtnMomoPaymentAdapter,
    OrangeMoneyPaymentAdapter,
  ],
  exports: [NotchPayAdapter, MtnMomoPaymentAdapter, OrangeMoneyPaymentAdapter],
})
export class PaymentGatewayModule {}
