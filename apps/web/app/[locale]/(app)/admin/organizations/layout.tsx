import type { ReactNode } from 'react';

import { PlatformPermissionLayout } from '@/components/layout/platform-permission-layout';
import { PERMISSION } from '@/lib/constants/permissions';

export default function OrganizationsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <PlatformPermissionLayout
      permission={[PERMISSION.PLATFORM_MANAGE_USERS, PERMISSION.PLATFORM_MANAGE_MARKETPLACE]}
      params={params}
    >
      {children}
    </PlatformPermissionLayout>
  );
}
