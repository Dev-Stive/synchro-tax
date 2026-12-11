import type { MfaFactorsControllerListResponse } from '@workspace/contracts';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';
import { revokeOwnMfaFactor } from './actions';

export default async function MfaFactorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireSession(locale);
  const t = await getTranslations('navigation.sidebar');
  const factors = await serverHttp.get<MfaFactorsControllerListResponse>('/v1/me/mfa/factors', {
    locale: locale as Locale,
    query: { includeRevoked: true },
  });

  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow={t('security')}
        title={t('mfaFactors')}
        description="Facteurs d’authentification associés à votre compte."
      />
      <div className="mb-4">
        <Link
          className="bg-primary text-primary-foreground inline-flex rounded-md px-4 py-2 text-sm font-medium"
          href="/me/security/mfa"
        >
          Configurer un facteur
        </Link>
      </div>
      <section className="space-y-3" aria-label={t('mfaFactors')}>
        {factors.length === 0 ? (
          <p className="text-muted-foreground rounded-xl border p-5 text-sm">
            Aucun facteur d’authentification n’est configuré.
          </p>
        ) : (
          factors.map((factor) => (
            <article
              key={factor.id}
              className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-5"
            >
              <div className="min-w-0 flex-1">
                <h2 className="font-medium">
                  <Link
                    className="underline-offset-4 hover:underline"
                    href={`/me/mfa-factors/${factor.id}`}
                  >
                    {factor.label || 'Application d’authentification'}
                  </Link>
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  {factor.kind.toUpperCase()} ·{' '}
                  {factor.confirmedAt ? 'Confirmé' : 'Configuration en attente'}
                </p>
              </div>
              <span
                className={
                  factor.revokedAt
                    ? 'text-muted-foreground text-sm'
                    : 'text-sm text-emerald-700 dark:text-emerald-400'
                }
              >
                {factor.revokedAt ? 'Révoqué' : factor.confirmedAt ? 'Actif' : 'À confirmer'}
              </span>
              {!factor.revokedAt && (
                <form action={revokeOwnMfaFactor}>
                  <input type="hidden" name="factorId" value={factor.id} />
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
          ))
        )}
      </section>
    </PageContainer>
  );
}
