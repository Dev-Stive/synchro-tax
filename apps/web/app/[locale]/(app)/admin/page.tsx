import { getTranslations } from 'next-intl/server';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { Link } from '@/i18n/navigation';
import { adminPaths } from '@/lib/constants/routes';
import { Card, CardContent } from '@workspace/ui/components/card';

export default async function AdminDashboardPage() {
  const t = await getTranslations('admin.dashboard');
  const sections = [
    [t('sections.users'), adminPaths.users],
    [t('sections.organizations'), adminPaths.organizations],
    [t('sections.accessControl'), adminPaths.accessControl],
    [t('sections.reference'), adminPaths.reference],
    [t('sections.compliance'), adminPaths.compliance],
    [t('sections.integrations'), adminPaths.integrations],
    [t('sections.appPlatform'), adminPaths.appPlatform],
    [t('sections.ledger'), adminPaths.ledger],
    [t('sections.payments'), adminPaths.payments],
    [t('sections.tax'), adminPaths.tax],
    [t('sections.support'), adminPaths.support],
    [t('sections.notifications'), adminPaths.notifications],
  ] as const;

  return (
    <PageContainer size="wide">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <nav aria-label={t('sectionsLabel')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map(([title, href]) => (
          <Link key={href} href={href} className="rounded-xl focus-visible:outline-none">
            <Card className="hover:border-primary/50 h-full transition-colors">
              <CardContent className="p-5">
                <h2 className="font-semibold">{title}</h2>
              </CardContent>
            </Card>
          </Link>
        ))}
      </nav>
    </PageContainer>
  );
}
