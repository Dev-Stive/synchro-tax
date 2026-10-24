/**
 * Rôle : Layout du groupe (auth) : AuthSplitLayout (formulaire + argumentaire). Header minimal avec logo + LocaleSwitcher. Ne contient aucun provider (hérités de [locale]/layout.tsx).
 *
 * Dépend de :
 *   - apps/web/components/auth/auth-split-layout.tsx
 *
 * À implémenter :
 *   - export default function AuthLayout({ children })
 */
import type { ReactNode } from 'react';

/** Layout `(auth)` — squelette à spécialiser. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
