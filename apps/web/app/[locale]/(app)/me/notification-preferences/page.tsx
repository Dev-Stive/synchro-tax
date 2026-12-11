import { getTranslations } from 'next-intl/server';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireSession } from '@/lib/auth/session';
import type { NotificationPreferenceRecord } from '@/features/notifications/notification-preferences/api';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';
import { PreferencesList } from '@/features/notifications/notification-preferences/preferences-list';
import type { NotificationRecord } from '@/features/notifications/notifications/api';

export default async function NotificationPreferencesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireSession(locale);
  const [t, preferences, notifications] = await Promise.all([
    getTranslations('navigation.sidebar'),
    serverHttp.get<NotificationPreferenceRecord[]>('/v1/me/notification-preferences', {
      locale: locale as Locale,
      query: { limit: 200 },
    }),
    serverHttp.get<NotificationRecord[]>('/v1/me/notifications', {
      locale: locale as Locale,
      query: { limit: 200 },
    }),
  ]);
  const eventTypes = [
    ...new Set([
      ...preferences.map((item) => item.event_type),
      ...notifications.map((item) => item.type),
    ]),
  ].sort();

  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow={t('account')}
        title={t('notificationPreferences')}
        description="Choisissez comment recevoir les notifications de votre compte."
      />
      <PreferencesList initialItems={preferences} eventTypes={eventTypes} />
    </PageContainer>
  );
}
