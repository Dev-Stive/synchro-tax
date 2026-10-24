'use client';

/**
 * Rôle : Parcours UI du cas d'usage `rate-limit`.
 *
 * Dépend de :
 *   - apps/web/features/app-platform/api/api.ts
 *
 * Ressources DB touchées : api_scopes, api_rate_limit_policies, app_listings, app_versions, app_credentials, app_installations, app_installation_events, app_access_tokens, oauth_authorization_codes, webhook_topics, webhook_subscriptions, webhook_deliveries, metafield_definitions, metafield_values, extension_points, app_extensions, app_plans, app_subscriptions
 *
 * À implémenter :
 *   - export function Rate-limitFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0020_app_platform
 */
import type { ReactNode } from 'react';

export interface RateLimitFlowProps {
  children?: ReactNode;
}

/** Composant RateLimitFlow — squelette à compléter. */
export function RateLimitFlow({ children }: RateLimitFlowProps) {
  return <div data-component="rate-limit-flow">{children}</div>;
}
