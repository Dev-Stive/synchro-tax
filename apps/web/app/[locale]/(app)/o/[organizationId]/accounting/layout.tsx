import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { requireOrganization } from '@/lib/auth/session';
import { PERMISSION } from '@/lib/constants/permissions';

export default async function AccountingLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const { session } = await requireOrganization(organizationId, locale);
  const permissions = session.organizationPermissions[organizationId] ?? [];
  if (
    !permissions.includes(PERMISSION.ACCOUNTING_READ) &&
    !permissions.includes(PERMISSION.PARTIES_READ)
  ) {
    notFound();
  }
  return <>{children}</>;
}
