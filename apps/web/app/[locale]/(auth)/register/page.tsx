import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowRight, BadgeInfo, UserRound } from 'lucide-react';

import { RegisterForm, RegistrationAside } from '@/components/auth/register-form';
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
  const t = await getTranslations({ locale, namespace: 'auth.registerPage' });
  return { title: `${t('title')} — GUC`, description: t('description') };
}

export default async function RegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'auth.registerPage' });

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
      <PublicSiteHeader currentPath="/register" locale={locale} />

      <section className="bg-[#002546] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-8 md:flex-row md:items-end md:justify-between md:px-6 md:py-10">
          <div className="max-w-3xl">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#a6c9f9]">
              <UserRound aria-hidden="true" className="size-4" />
              {t('eyebrow')}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{t('title')}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#d3e4ff]">{t('description')}</p>
          </div>
          <div className="flex max-w-sm items-start gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-xs leading-5 text-[#e1ebf8]">
            <BadgeInfo aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#a6c9f9]" />
            {t('prototypeNotice')}
          </div>
        </div>
      </section>

      <main className="mx-auto grid w-full min-w-0 max-w-[1440px] items-start gap-5 px-4 py-6 md:px-6 md:py-8 lg:grid-cols-12">
        <div className="min-w-0 space-y-5 lg:col-span-8">
          <section className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_1px_3px_rgba(18,59,99,0.04)] sm:p-6">
            <RegisterForm />
          </section>

          <section className="grid gap-3 sm:grid-cols-3">
            {[
              [t('privacyTitle'), t('privacyDescription')],
              [t('verificationTitle'), t('verificationDescription')],
              [t('journeyTitle'), t('journeyDescription')],
            ].map(([title, description]) => (
              <div className="rounded-xl border border-[#e2e8f0] bg-[#eff4ff] p-4" key={title}>
                <h2 className="text-sm font-semibold text-[#002546]">{title}</h2>
                <p className="mt-1 text-xs leading-5 text-[#64748b]">{description}</p>
              </div>
            ))}
          </section>
        </div>

        <div className="min-w-0 lg:col-span-4">
          <RegistrationAside />
        </div>
      </main>

      <footer className="border-t border-[#e2e8f0] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-5 text-xs text-[#64748b] sm:flex-row sm:items-center sm:justify-between md:px-6">
          <span>{t('footer')}</span>
          <Link
            className="inline-flex items-center gap-1 font-medium text-[#00629f] hover:underline"
            href="/support"
          >
            {t('supportLink')} <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
