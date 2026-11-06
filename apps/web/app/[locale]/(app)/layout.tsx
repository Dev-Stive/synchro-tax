/**
 * Rôle : Layout du groupe (app) authentifié. Monte AppShell. Vérifie la session via requireSession() — redirige /fr/login si absente. Charge l'utilisateur + permissions depuis le cookie.
 *
 * Dépend de :
 *   - apps/web/components/layout/app-shell.tsx
 *   - apps/web/lib/auth/session.ts
 *
 * À implémenter :
 *   - export default async function AppLayout({ children })
 *
 * À respecter :
 *   - Server Component — requireSession() redirige si null.
 *   - Passe user + permissions en props à AppShell.
 */
import type { ReactNode } from 'react';

/** Layout `(app)` — squelette à spécialiser. */

// app/[locale]/(app)/layout.tsx
import { AppShell } from '@/components/layout/app-shell';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
