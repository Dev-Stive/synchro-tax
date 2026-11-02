import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowRight, BookOpenCheck, LifeBuoy, LockKeyhole, ReceiptText } from 'lucide-react';

import { LoginForm } from '@/components/auth/login-form';
import { PublicSiteHeader } from '@/components/layout/public-site-header';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'auth.loginPage' });
  return { title: `${t('title')} — GUC`, description: t('lead') };
}

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'auth.loginPage' });

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
      <PublicSiteHeader currentPath="/login" locale={locale} />

      <main className="mx-auto w-full max-w-[1200px] px-4 py-8 md:px-6 md:py-12">
        <div className="mb-7 border-b border-[#dce9ff] pb-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#00629f]">
            {t('brand')}
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#002546] md:text-3xl">
            {t('title')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#526174]">{t('lead')}</p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <section
            aria-labelledby="login-card-title"
            className="rounded-2xl border border-[#e6ebf2] bg-white p-5 shadow-[0_8px_30px_rgba(18,59,99,0.06)] sm:p-8 lg:col-span-7"
          >
            <div className="mb-7">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#eff4ff] px-3 py-1.5 text-xs font-semibold text-[#123b63]">
                <LockKeyhole aria-hidden="true" className="size-3.5" />
                {t('accountAccess')}
              </span>
              <h2 id="login-card-title" className="mt-4 text-xl font-semibold text-[#002546]">
                {t('welcome')}
              </h2>
              <p className="mt-1 text-sm text-[#64748b]">{t('instructions')}</p>
            </div>

            <LoginForm />

            <p className="mt-6 border-t border-[#e6ebf2] pt-5 text-xs leading-5 text-[#64748b]">
              {t('securityNotice')}
            </p>
          </section>

          <aside className="space-y-4 lg:col-span-5">
            <section className="overflow-hidden rounded-2xl bg-[#002546] p-6 text-white shadow-[0_8px_30px_rgba(18,59,99,0.12)] sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#a6c9f9]">
                {t('workspace')}
              </p>
              <h2 className="mt-3 text-xl font-semibold leading-7">{t('workspaceTitle')}</h2>
              <p className="mt-2 text-sm leading-6 text-[#e1ebf8]">{t('workspaceDescription')}</p>

              <ul className="mt-6 space-y-3">
                <li className="flex gap-3 rounded-xl bg-white/5 p-3">
                  <ReceiptText
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-[#a6c9f9]"
                  />
                  <span>
                    <span className="block text-sm font-medium">{t('services')}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-[#d3e4fe]">
                      {t('servicesDescription')}
                    </span>
                  </span>
                </li>
                <li className="flex gap-3 rounded-xl bg-white/5 p-3">
                  <BookOpenCheck
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-[#a6c9f9]"
                  />
                  <span>
                    <span className="block text-sm font-medium">{t('activity')}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-[#d3e4fe]">
                      {t('activityDescription')}
                    </span>
                  </span>
                </li>
              </ul>
            </section>

            <section className="flex items-start gap-4 rounded-2xl border border-[#e6ebf2] bg-white p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#eff4ff] text-[#00629f]">
                <LifeBuoy aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#002546]">{t('help')}</h2>
                <p className="mt-1 text-sm leading-5 text-[#64748b]">{t('helpDescription')}</p>
                <Link
                  className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#00629f] hover:underline"
                  href="/support"
                >
                  {t('helpLink')} <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </main>

      <footer className="border-t border-[#e2e8f0] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-5 text-xs text-[#64748b] sm:flex-row sm:items-center sm:justify-between md:px-6">
          <span>{t('footer')}</span>
          <Link className="font-medium text-[#00629f] hover:underline" href="/support">
            {t('supportLink')}
          </Link>
        </div>
      </footer>
    </div>
  );
}
