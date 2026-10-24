'use client';

/**
 * Rôle : Parcours UI du cas d'usage `publish-outbox`.
 *
 * Dépend de :
 *   - apps/web/features/compliance/api/api.ts
 *
 * Ressources DB touchées : audit_events, data_requests, retention_policies, outbox_events, api_idempotency_keys, state_transitions
 *
 * À implémenter :
 *   - export function Publish-outboxFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0001_foundation, 0009_platform, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface PublishOutboxFlowProps {
  children?: ReactNode;
}

/** Composant PublishOutboxFlow — squelette à compléter. */
export function PublishOutboxFlow({ children }: PublishOutboxFlowProps) {
  return <div data-component="publish-outbox-flow">{children}</div>;
}
