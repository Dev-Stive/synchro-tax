'use client';

/**
 * Rôle : Parcours UI du cas d'usage `record-audit`.
 *
 * Dépend de :
 *   - apps/web/features/compliance/api/api.ts
 *
 * Ressources DB touchées : audit_events, data_requests, retention_policies, outbox_events, api_idempotency_keys, state_transitions
 *
 * À implémenter :
 *   - export function Record-auditFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0001_foundation, 0009_platform, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface RecordAuditFlowProps {
  children?: ReactNode;
}

/** Composant RecordAuditFlow — squelette à compléter. */
export function RecordAuditFlow({ children }: RecordAuditFlowProps) {
  return <div data-component="record-audit-flow">{children}</div>;
}
