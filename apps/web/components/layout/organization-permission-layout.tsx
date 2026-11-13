import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { requireOrganization } from '@/lib/auth/session';
import type { PermissionCode } from '@/lib/constants/permissions';

export async function OrganizationPermissionLayout({
  children,
  params,
  permission,
}: {
  children: ReactNode;
  params: Promise<{ locale: string; organizationId: string }>;
  permission: PermissionCode;
}) {
  const { locale, organizationId } = await params;
  const { session } = await requireOrganization(organizationId, locale);
  if (!session.organizationPermissions[organizationId]?.includes(permission)) {
    notFound();
  }
  return <>{children}</>;
}
