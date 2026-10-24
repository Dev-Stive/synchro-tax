'use client';

/**
 * Rôle : Masque les enfants si la permission n'est pas accordée (UX only).
 *
 * Dépend de :
 *   - apps/web/lib/auth/session.ts
 *
 * À implémenter :
 *   - export function PermissionGate({ session, permission, children, fallback })
 *
 * À respecter :
 *   - ⚠️ UX uniquement — vérif serveur obligatoire.
 */
import type { ReactNode } from 'react';
import { use } from 'react';

import type { Session } from '@/lib/auth/session';

/**
 * Masque les enfants si la permission n'est pas accordée.
 * ⚠️ UX uniquement — la vraie vérification est côté serveur.
 */
export function PermissionGate({
  session,
  permission,
  children,
  fallback = null,
}: {
  session: Promise<Session | null> | Session | null;
  permission: string;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const s = session instanceof Promise ? use(session) : session;
  const allowed = s?.permissions.includes(permission) ?? false;
  return <>{allowed ? children : fallback}</>;
}
