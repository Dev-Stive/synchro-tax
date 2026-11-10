/**
 * Rôle : Sélecteur des organisations accessibles, sous l'espace
 * tableau de bord (`/dashboard/organizations`).
 */

import { getTranslations } from 'next-intl/server';

import { buttonVariants } from '@workspace/ui/components/button';

import { EmptyState } from '@/components/common/empty-state';
import { listMyOrganizations } from '@/features/me/organizations/api';
import { OrganizationSelectionList } from '@/features/me/organizations/organization-selection-list';
import { Link, redirect } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { isApiError } from '@/lib/api/errors';
import { authPaths } from '@/lib/constants/routes';

export default async function DashboardOrganizationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: 'organizations' });
  let orgs: Awaited<ReturnType<typeof listMyOrganizations>>;
  try {
    orgs = await listMyOrganizations(locale as Locale);
  } catch (error) {
    if (isApiError(error) && error.status === 401) {
      redirect({ href: authPaths.login, locale: locale as Locale });
    }
    throw error;
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">{t('title')}</h1>
      {orgs.length === 0 ? (
        <EmptyState
          variant="hero"
          title={t('onboarding.emptyTitle')}
          description={t('onboarding.emptyDescription')}
          action={
            <Link
              href="/dashboard/organizations/new"
              className={buttonVariants({ variant: 'default' })}
            >
              {t('createOrganization')}
            </Link>
          }
        />
      ) : (
        <OrganizationSelectionList organizations={orgs} />
      )}
    </div>
  );
}
