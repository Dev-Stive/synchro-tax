/**
 * Rôle : Layout de l'espace plateforme. Vérifie platform_role_assignments actif pour l'utilisateur. Sinon → notFound(). Réutilise AppShell.
 *
 * Dépend de :
 *   - apps/web/components/layout/app-shell.tsx
 *
 * Ressources DB touchées : platform_role_assignments
 *
 * À implémenter :
 *   - export default async function PlatformLayout({ children })
 *
 * À respecter :
 *   - Server Component — vérifie le rôle plateforme.
 *   - Un rôle de plateforme n'ouvre AUCUN droit métier.
 *
 * Migrations d'origine : 0003_organizations_access
 */
import type { ReactNode } from 'react';

/** Layout `platform` — squelette à spécialiser. */
export default function PlatformLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
