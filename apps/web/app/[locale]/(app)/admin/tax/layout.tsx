import type { ReactNode } from 'react';

import { PlatformPermissionLayout } from '@/components/layout/platform-permission-layout';
import { PERMISSION } from '@/lib/constants/permissions';

export default function TaxLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <PlatformPermissionLayout permission={PERMISSION.PLATFORM_VALIDATE_RULES} params={params}>
      {children}
    </PlatformPermissionLayout>
  );
}
