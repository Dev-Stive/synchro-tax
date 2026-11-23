import { DemoNotificationPreferencesPage } from '@/components/notifications/demo-notifications';
import { isMockAuthEnabled } from '@/lib/auth/mock-auth';

export default function NotificationPreferencesPage() {
  if (isMockAuthEnabled()) {
    return <DemoNotificationPreferencesPage />;
  }

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-semibold">Preferences de reception</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Les preferences seront chargees depuis votre compte.
      </p>
    </main>
  );
}
