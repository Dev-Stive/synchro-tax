import { getTranslations } from 'next-intl/server';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { Link } from '@/i18n/navigation';
import { adminPaths } from '@/lib/constants/routes';
import { PERMISSION } from '@/lib/constants/permissions';
import { requireSession } from '@/lib/auth/session';
import { Card, CardContent } from '@workspace/ui/components/card';
import {
  ArrowUpRight,
  BellRing,
  Blocks,
  BookOpen,
  BookOpenCheck,
  Building,
  ClipboardCheck,
  CreditCard,
  Headset,
  PlugZap,
  ReceiptText,
  ShieldCheck,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';

type AdminSection = {
  title: string;
  href: string;
  icon: LucideIcon;
  permissions: string[];
};

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations('admin.dashboard');
  const session = await requireSession(locale);
  const sections: AdminSection[] = [
    {
      title: t('sections.users'),
      href: adminPaths.users,
      icon: UsersRound,
      permissions: [PERMISSION.PLATFORM_MANAGE_USERS],
    },
    {
      title: t('sections.organizations'),
      href: adminPaths.organizations,
      icon: Building,
      permissions: [PERMISSION.PLATFORM_MANAGE_USERS, PERMISSION.PLATFORM_MANAGE_MARKETPLACE],
    },
    {
      title: t('sections.accessControl'),
      href: adminPaths.roles,
      icon: ShieldCheck,
      permissions: [PERMISSION.PLATFORM_MANAGE_USERS],
    },
    {
      title: t('sections.reference'),
      href: adminPaths.referenceCountries,
      icon: BookOpen,
      permissions: [PERMISSION.PLATFORM_MANAGE_REFERENCES],
    },
    {
      title: t('sections.compliance'),
      href: adminPaths.auditEvents,
      icon: ClipboardCheck,
      permissions: [PERMISSION.PLATFORM_READ_AUDIT],
    },
    {
      title: t('sections.integrations'),
      href: adminPaths.integrationProviders,
      icon: PlugZap,
      permissions: [PERMISSION.PLATFORM_MANAGE_INTEGRATIONS],
    },
    {
      title: t('sections.appPlatform'),
      href: adminPaths.appListings,
      icon: Blocks,
      permissions: [PERMISSION.PLATFORM_REVIEW_APPS],
    },
    {
      title: t('sections.ledger'),
      href: adminPaths.accountPlans,
      icon: BookOpenCheck,
      permissions: [PERMISSION.PLATFORM_READ_AUDIT],
    },
    {
      title: t('sections.payments'),
      href: adminPaths.paymentProviders,
      icon: CreditCard,
      permissions: [PERMISSION.PLATFORM_MANAGE_REFERENCES],
    },
    {
      title: t('sections.tax'),
      href: adminPaths.taxRules,
      icon: ReceiptText,
      permissions: [PERMISSION.PLATFORM_VALIDATE_RULES],
    },
    {
      title: t('sections.support'),
      href: adminPaths.supportTickets,
      icon: Headset,
      permissions: [PERMISSION.PLATFORM_HANDLE_SUPPORT],
    },
    {
      title: t('sections.notifications'),
      href: adminPaths.messageTemplates,
      icon: BellRing,
      permissions: [PERMISSION.PLATFORM_HANDLE_SUPPORT],
    },
  ].filter(({ permissions }) =>
    permissions.every((permission) => session.platformPermissions.has(permission)),
  );

  return (
    <PageContainer size="wide">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <nav aria-label={t('sectionsLabel')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map(({ title, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="focus-visible:ring-ring group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
          >
            <Card className="border-border/70 group-hover:border-primary/40 h-full transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
              <CardContent className="flex min-h-24 items-center justify-between gap-4 p-5">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground grid size-11 shrink-0 place-items-center rounded-xl transition-colors">
                    <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <h2 className="font-semibold tracking-tight">{title}</h2>
                </div>
                <ArrowUpRight
                  className="text-muted-foreground/60 group-hover:text-primary size-4 shrink-0 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </CardContent>
            </Card>
          </Link>
        ))}
      </nav>
    </PageContainer>
  );
}
