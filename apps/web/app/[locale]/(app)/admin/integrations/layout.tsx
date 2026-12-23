import { Suspense, type ReactNode } from 'react';

import { PlatformPermissionLayout } from '@/components/layout/platform-permission-layout';
import { ResourceOverlay } from '@/components/layout/resource-overlay';
import { integrationRegistry } from '@/features/integrations/registry';
import { PERMISSION } from '@/lib/constants/permissions';

/** Protège l’espace plateforme Intégrations et monte ses fiches en overlay. */
export default function IntegrationsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <PlatformPermissionLayout permission={PERMISSION.PLATFORM_MANAGE_INTEGRATIONS} params={params}>
      {children}
      <Suspense fallback={null}>
        <ResourceOverlay registry={integrationRegistry} basePath="/admin/integrations" />
      </Suspense>
    </PlatformPermissionLayout>
  );
}
