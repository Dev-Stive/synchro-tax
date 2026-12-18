import { Suspense, type ReactNode } from 'react';

import { PlatformPermissionLayout } from '@/components/layout/platform-permission-layout';
import { ResourceOverlay } from '@/components/layout/resource-overlay';
import { PERMISSION } from '@/lib/constants/permissions';
import { capabilityTypesRegistry } from '@/features/integrations/capability-types/registry';
import { adminPaths } from '@/lib/constants/routes';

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
        <ResourceOverlay
          registry={capabilityTypesRegistry}
          basePath={adminPaths.integrationCapabilityTypes.replace(/\/[^/]+$/, '')}
          strictResourceMatch
        />
      </Suspense>
    </PlatformPermissionLayout>
  );
}
