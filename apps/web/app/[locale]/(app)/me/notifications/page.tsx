import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { getTranslations } from 'next-intl/server';
import { requireSession } from '@/lib/auth/session';
import type { NotificationRecord } from '@/features/notifications/notifications/api';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';
import { NotificationsList } from '@/features/notifications/notifications/notifications-list';

export default async function NotificationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ filter?: string | string[] }>;
}) {
  const { locale } = await params;
  await requireSession(locale);
  const [{ filter }, t, notifications] = await Promise.all([
    searchParams,
    getTranslations('navigation.sidebar'),
    serverHttp.get<NotificationRecord[]>('/v1/me/notifications', {
      locale: locale as Locale,
      query: { limit: 200 },
    }),
  ]);
  const selectedFilter = Array.isArray(filter) ? filter[0] : filter;
  const visibleNotifications = notifications.filter((item) =>
    selectedFilter === 'unread' ? item.read_at === null : true,
  );

  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow={t('account')}
        title={t('notifications')}
        description={t('notificationsDescription')}
      />
      <nav className="flex gap-2" aria-label="Filtrer les notifications">
        <a className="hover:bg-muted rounded-md border px-3 py-2 text-sm" href="?filter=all">
          Toutes
        </a>
        <a className="hover:bg-muted rounded-md border px-3 py-2 text-sm" href="?filter=unread">
          Non lues
        </a>
      </nav>
      <NotificationsList
        initialItems={visibleNotifications}
        locale={locale}
        unreadOnly={selectedFilter === 'unread'}
      />
    </PageContainer>
  );
}
