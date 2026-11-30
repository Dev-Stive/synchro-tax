import { Suspense, type ReactNode } from 'react';

import { ResourceOverlay } from '@/components/layout/resource-overlay';
import { accountingRegistry } from '@/features/accounting/overlay/registry';
import { adminPaths } from '@/lib/constants/routes';

export default function AccountingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Suspense fallback={null}>
        <ResourceOverlay
          registry={accountingRegistry}
          basePath={adminPaths.accounting}
          strictResourceMatch
        />
      </Suspense>
    </>
  );
}
