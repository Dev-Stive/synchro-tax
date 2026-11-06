import { Landmark, LockKeyhole, Menu, X } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import {
  DesktopLanguageSwitcher,
  MobileLanguageSwitcher,
} from '@/components/layout/mobile-language-switcher';
import { Link } from '@/i18n/navigation';

export async function PublicSiteHeader({
  locale,
  currentPath = '/',
}: {
  locale: string;
  currentPath?: '/login' | '/register' | '/password/reset' | '/';
}) {
  const t = await getTranslations('navigation');
  const accessibility = await getTranslations('common.accessibility');

  return (
    <header className="sticky top-0 z-40 border-b border-[#e2e8f0] bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-6">
        <Link
          href="/"
          aria-label={`GUC Cameroun, ${t('home')}`}
          className="flex min-w-0 items-center gap-3"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#002546] text-white">
            <Landmark aria-hidden="true" className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-sm font-bold text-[#002546]">
              GUC{' '}
              <span className="rounded bg-[#eff4ff] px-1.5 py-0.5 text-[10px]">MINFI / DGI</span>
            </span>
            <span className="hidden text-xs text-[#64748b] sm:block">
              {locale === 'en'
                ? 'Unified Taxpayer Portal · Cameroon'
                : 'Guichet Unique du Contribuable · Cameroun'}
            </span>
          </span>
        </Link>

        <nav
          aria-label={accessibility('mainNavigation')}
          className="hidden items-center gap-1 lg:flex"
        >
          <Link className="rounded-md px-3 py-2 text-sm text-[#475569] hover:bg-[#eff4ff]" href="/">
            {t('home')}
          </Link>
          <Link
            className="rounded-md px-3 py-2 text-sm text-[#475569] hover:bg-[#eff4ff]"
            href="/about"
          >
            {t('about')}
          </Link>
          <Link
            className="rounded-md px-3 py-2 text-sm text-[#475569] hover:bg-[#eff4ff]"
            href="/features"
          >
            {t('features')}
          </Link>
          <Link
            className="rounded-md px-3 py-2 text-sm text-[#475569] hover:bg-[#eff4ff]"
            href="/marketplace"
          >
            {t('marketplace')}
          </Link>
          <Link
            className="rounded-md px-3 py-2 text-sm text-[#475569] hover:bg-[#eff4ff]"
            href="/support"
          >
            {t('support')}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden lg:flex">
            <DesktopLanguageSwitcher href={currentPath} />
          </div>
          <Link
            className="hidden items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[#002546] hover:bg-[#eff4ff] sm:inline-flex"
            href="/login"
          >
            <LockKeyhole aria-hidden="true" className="size-4" />
            {t('signIn')}
          </Link>
          <details className="group relative lg:hidden">
            <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg border border-[#e2e8f0] text-[#002546] hover:bg-[#eff4ff] [&::-webkit-details-marker]:hidden">
              <span className="sr-only">{accessibility('openMenu')}</span>
              <Menu aria-hidden="true" className="size-5 group-open:hidden" />
              <X aria-hidden="true" className="hidden size-5 group-open:block" />
            </summary>
            <nav
              aria-label={accessibility('mainNavigation')}
              className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-56 flex-col gap-1 rounded-lg border border-[#e2e8f0] bg-white p-2 shadow-lg"
            >
              <Link
                className="rounded-md px-3 py-2.5 text-sm text-[#475569] hover:bg-[#eff4ff]"
                href="/"
              >
                {t('home')}
              </Link>
              <Link
                className="rounded-md px-3 py-2.5 text-sm text-[#475569] hover:bg-[#eff4ff]"
                href="/about"
              >
                {t('about')}
              </Link>
              <Link
                className="rounded-md px-3 py-2.5 text-sm text-[#475569] hover:bg-[#eff4ff]"
                href="/features"
              >
                {t('features')}
              </Link>
              <Link
                className="rounded-md px-3 py-2.5 text-sm text-[#475569] hover:bg-[#eff4ff]"
                href="/marketplace"
              >
                {t('marketplace')}
              </Link>
              <Link
                className="rounded-md px-3 py-2.5 text-sm text-[#475569] hover:bg-[#eff4ff]"
                href="/support"
              >
                {t('support')}
              </Link>
              <Link
                className="rounded-md px-3 py-2.5 text-sm font-medium text-[#002546] hover:bg-[#eff4ff]"
                href="/login"
              >
                {t('signIn')}
              </Link>
              <MobileLanguageSwitcher href={currentPath} />
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
