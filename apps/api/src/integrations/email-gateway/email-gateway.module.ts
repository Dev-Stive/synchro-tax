/**
 * Rôle : Adaptateur Courriel transactionnel — regroupe client, mapper, webhook.
 *
 * Dépend de :
 *   - apps/api/src/integrations/email-gateway/email-gateway.client.ts
 *   - apps/api/src/integrations/email-gateway/email-gateway.mapper.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capabilities, integration_exchanges
 *
 * À implémenter :
 *   - @Module({...}) export class Email-gatewayModule
 *
 * À respecter :
 *   - Capacités : messaging.email.send
 *   - Niveau de preuve : to_choose — SendGrid / Resend / Mailgun
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
// email-gateway.module — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: email-gateway.module');
}
