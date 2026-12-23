'use client';

import type { ReactNode } from 'react';
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import { PageContainer } from '@/components/layout/page-container';
import { Link } from '@/i18n/navigation';
import { getTaxScopedResourcePath } from '@/features/tax/scope/routes';

/** Provides scope-aware navigation for a rule's nested test-case route. */
export function RuleTestCasesRouteLayout({
  children,
  countryCode = null,
}: {
  children: ReactNode;
  countryCode?: string | null;
}) {
  const t = useTranslations('admin.tax.ruleTestCases');

  return (
    <>
      <PageContainer as="div" size="wide" paddingY="sm" className="pb-0">
        <div className="mb-3 flex items-center">
          <Link
            href={getTaxScopedResourcePath(countryCode, 'rules')}
            className="text-muted-foreground hover:text-foreground inline-flex h-9 items-center gap-2 rounded-md text-sm font-medium"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden />
            {t('actions.backToRules')}
          </Link>
        </div>
      </PageContainer>
      {children}
    </>
  );
}
