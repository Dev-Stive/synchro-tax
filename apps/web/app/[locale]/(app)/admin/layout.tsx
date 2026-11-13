import type { ReactNode } from 'react';

import { requirePlatformRole } from '@/lib/auth/session';

/** Layout serveur de l'administration ; l'API vérifie le rôle plateforme actif. */
export default async function AdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requirePlatformRole(locale);

  return <>{children}</>;
}
