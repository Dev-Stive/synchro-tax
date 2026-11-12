import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import type { PlatformOrganizationsControllerListResponse } from '@workspace/contracts';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { routing } from '@/i18n/routing';
import { serverRequest } from '@/lib/api/server';
import { hasLocale } from 'next-intl';

export default async function AdminOrganizationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const [t, result] = await Promise.all([
    getTranslations('admin.dashboard'),
    serverRequest<PlatformOrganizationsControllerListResponse>('/v1/platform/organizations', {
      query: { limit: 50 },
      locale,
    }),
  ]);

  return (
    <PageContainer size="wide">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('sections.organizations')}
        description={t('description')}
      />
      {result.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('empty')}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {result.items.map((organization) => (
            <li key={organization.id} className="flex flex-wrap justify-between gap-2 p-4">
              <span className="font-medium">
                {organization.tradeName || organization.legalName}
              </span>
              <span className="text-muted-foreground text-sm">
                {organization.countryCode} · {organization.kind}
              </span>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
