'use client';

/**
 * Rôle : Parcours UI du cas d'usage `subscribe-webhook`.
 *
 * Dépend de :
 *   - apps/web/features/app-platform/api/api.ts
 *
 * Ressources DB touchées : api_scopes, api_rate_limit_policies, app_listings, app_versions, app_credentials, app_installations, app_installation_events, app_access_tokens, oauth_authorization_codes, webhook_topics, webhook_subscriptions, webhook_deliveries, metafield_definitions, metafield_values, extension_points, app_extensions, app_plans, app_subscriptions
 *
 * À implémenter :
 *   - export function Subscribe-webhookFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0020_app_platform
 */
import type { ReactNode } from 'react';

export interface SubscribeWebhookFlowProps {
  children?: ReactNode;
}

/** Composant SubscribeWebhookFlow — squelette à compléter. */
export function SubscribeWebhookFlow({ children }: SubscribeWebhookFlowProps) {
  return <div data-component="subscribe-webhook-flow">{children}</div>;
}
