import type { ReactNode } from 'react';

import type { PermissionCode } from '@/lib/constants/permissions';
import { requirePlatformPermission } from '@/lib/auth/session';

export async function PlatformPermissionLayout({
  children,
  params,
  permission,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
  permission: PermissionCode | readonly PermissionCode[];
}) {
  const { locale } = await params;
  await requirePlatformPermission(permission, locale);
  return <>{children}</>;
}
