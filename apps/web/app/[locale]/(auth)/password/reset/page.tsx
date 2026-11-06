/*import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { LockKeyhole, ShieldCheck } from 'lucide-react';

import { PasswordResetForm, RecoveryGuidance } from '@/components/auth/password-reset-form';
import { PublicSiteHeader } from '@/components/layout/public-site-header';
import { routing } from '@/i18n/routing';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'auth.resetPage' });
  return { title: `${t('title')} — GUC`, description: t('description') };
}

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'auth.resetPage' });

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
      <PublicSiteHeader currentPath="/reset-password" locale={locale} />

      <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-6 md:py-9">
        <div className="mb-6 flex flex-col gap-5 border-b border-[#dce9ff] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#00629f]">
              <ShieldCheck aria-hidden="true" className="size-4" />
              {t('eyebrow')}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#002546] md:text-3xl">
              {t('title')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#526174]">{t('description')}</p>
          </div>
          <div className="inline-flex items-center gap-3 self-start rounded-xl bg-[#eff4ff] px-4 py-3 lg:self-auto">
            <span className="flex size-9 items-center justify-center rounded-lg bg-white text-[#00629f]">
              <LockKeyhole aria-hidden="true" className="size-4" />
            </span>
            <span>
              <span className="block text-xs font-semibold text-[#002546]">
                {t('protectionTitle')}
              </span>
              <span className="mt-0.5 block text-xs text-[#64748b]">{t('privacy')}</span>
            </span>
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <section
            aria-label={t('formLabel')}
            className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(18,59,99,0.06)] sm:p-7 lg:col-span-7"
          >
            <PasswordResetForm />
          </section>

          <div className="lg:col-span-5">
            <RecoveryGuidance />
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#dce9ff] pt-5 text-xs text-[#64748b]">
          <span>{t('footer')}</span>
          <span>{t('securityNotice')}</span>
        </div>
      </main>
    </div>
  );
}

*/

/**
 * Rôle : Page de confirmation de reset (`/password/reset`). Lit
 * `searchParams.email` / `searchParams.phone` (Server Component
 * prop — Next.js 14+), puis rend `<ResetPasswordFlow>`.
 *
 * **Pas de `<Suspense>` nécessaire** — `searchParams` est une prop
 * Server Component, résolue au rendu. Aucun hook client
 * `useSearchParams()` dans la chaîne.
 *
 * ⚠️ **Session déjà active → redirect `/`** — un utilisateur
 *    connecté qui arrive sur `/password/reset` (via lien email
 *    périmé, retour arrière) n'a rien à faire ici. Rediriger
 *    proprement évite la confusion.
 *
 * ⚠️ **`?email=` / `?phone=` — source de vérité** — passés tels
 *    quels au flow. Si les deux absents, le flow affiche un
 *    `<EmptyState title="Lien invalide">`.
 *
 * ⚠️ **Aucun lookup d'organisation** — le reset password est
 *    global à l'utilisateur (pas org-scoped). Pas de branding
 *    org dans le header, pas de `?org=` à lire.
 *
 * Dépend de :
 *   - `next/navigation` (`redirect`)
 *   - `@/features/auth/flows/reset-password-flow`
 *     (`ResetPasswordFlow`)
 *   - `@/lib/auth/session` (`getSession`)
 */

import { redirect } from 'next/navigation';

import { getSession } from '@/lib/auth/session';
import { VerifyResetCodeFlow } from '@/features/auth/flows/verify-reset-code-flow';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props de la page — `params` (locale) + `searchParams` (email, phone).
 * Les deux sont des `Promise` (Next.js 14+) à await.
 */
interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    email?: string;
    phone?: string;
  }>;
}

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

export default async function ResetPasswordPage({ params, searchParams }: PageProps) {
  const { locale } = await params;

  // ── Session déjà active → redirect (reset inutile) ────────────────
  const session = await getSession(locale);
  if (session) {
    redirect(`/${locale}`);
  }

  return (
    <div className="bg-muted/30 flex min-h-svh items-center justify-center px-4 py-12">
      <div className="bg-card w-full max-w-md rounded-xl border p-8 shadow-sm">
        <VerifyResetCodeFlow />;
      </div>
    </div>
  );
}
