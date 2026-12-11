import type { MeControllerListSessionsResponse } from '@workspace/contracts';
import { Laptop, Smartphone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';
import { revokeMySession } from './actions';

export default async function SessionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireSession(locale);
  const t = await getTranslations('navigation.sidebar');
  const sessions = await serverHttp.get<MeControllerListSessionsResponse>('/v1/me/sessions', {
    locale: locale as Locale,
    query: { includeRevoked: true },
  });

  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow={t('account')}
        title={t('sessions')}
        description={t('sessionsDescription')}
      />
      <section className="space-y-3" aria-label={t('sessions')}>
        {sessions.length === 0 ? (
          <p className="text-muted-foreground rounded-xl border p-5 text-sm">
            Aucune session active ou récente.
          </p>
        ) : (
          sessions.map((item) => {
            const active = !item.revokedAt && new Date(item.expiresAt).getTime() > Date.now();
            return (
              <article
                key={item.id}
                className="bg-card flex flex-wrap items-center gap-4 rounded-xl border p-5"
              >
                <span className="bg-muted text-muted-foreground grid size-10 place-items-center rounded-lg">
                  {item.userAgent?.toLowerCase().includes('mobile') ? (
                    <Smartphone className="size-5" aria-hidden="true" />
                  ) : (
                    <Laptop className="size-5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-medium">{item.isCurrent ? 'Session actuelle' : 'Session'}</h2>
                  <p className="text-muted-foreground mt-1 break-all text-xs">
                    {item.userAgent || 'Appareil non identifié'}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Dernière activité : {new Date(item.lastSeenAt).toLocaleString(locale)}
                  </p>
                </div>
                <span
                  className={
                    active
                      ? 'text-sm text-emerald-700 dark:text-emerald-400'
                      : 'text-muted-foreground text-sm'
                  }
                >
                  {active ? 'Active' : 'Terminée'}
                </span>
                {active && !item.isCurrent && (
                  <form action={revokeMySession}>
                    <input type="hidden" name="sessionId" value={item.id} />
                    <input type="hidden" name="locale" value={locale} />
                    <button
                      className="hover:bg-muted rounded-md border px-3 py-2 text-sm"
                      type="submit"
                    >
                      Révoquer
                    </button>
                  </form>
                )}
              </article>
            );
          })
        )}
      </section>
    </PageContainer>
  );
}
