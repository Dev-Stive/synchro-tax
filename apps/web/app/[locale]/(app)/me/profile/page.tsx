import { Check, Mail, Phone, ShieldCheck, UserRound } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { requireSession } from '@/lib/auth/session';
import { mePaths } from '@/lib/constants/routes';
import { updateOwnProfile } from './actions';

const localeNames: Record<string, string> = {
  fr: 'Fran\u00e7ais',
  en: 'English',
  es: 'Espa\u00f1ol',
  pt: 'Portugu\u00eas',
  ar: '\u0627\u0644\u0639\u0631\u0628\u064a\u0629',
  sg: 'S\u00e4ng\u00f6',
};

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const [session, navigation, columns, values, forms, success] = await Promise.all([
    requireSession(locale),
    getTranslations('navigation.sidebar'),
    getTranslations('auth.platformUsers.table.columns'),
    getTranslations('auth.platformUsers.table.values'),
    getTranslations('auth.platformUsers.table.actionForms'),
    getTranslations('auth.platformUsers.table.page.success'),
  ]);
  const user = session.user;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-5 sm:p-8">
      <header className="flex items-start gap-4">
        <span className="bg-primary/10 text-primary grid size-12 shrink-0 place-items-center rounded-xl">
          <UserRound className="size-6" aria-hidden="true" />
        </span>
        <div>
          <p className="text-muted-foreground text-sm">{navigation('account')}</p>
          <h1 className="text-2xl font-semibold">{navigation('profile')}</h1>
          <p className="text-muted-foreground mt-1 text-sm">{forms('profileScope.description')}</p>
        </div>
      </header>

      {query.saved === '1' && (
        <p
          className="flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-600/5 p-3 text-sm"
          role="status"
        >
          <Check className="size-4 text-emerald-700" aria-hidden="true" />
          {success('profile')}
        </p>
      )}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.7fr)]">
        <form action={updateOwnProfile} className="bg-card space-y-5 rounded-2xl border p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">{forms('edit.title')}</h2>
            <p className="text-muted-foreground mt-1 text-sm">{forms('fullNameHelp')}</p>
          </div>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">{forms('fields.fullName')}</span>
            <input
              autoComplete="name"
              className="bg-background w-full rounded-md border px-3 py-2.5"
              defaultValue={user.fullName ?? ''}
              maxLength={200}
              minLength={2}
              name="fullName"
              required
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">{forms('fields.locale')}</span>
            <select
              className="bg-background w-full rounded-md border px-3 py-2.5"
              defaultValue={user.locale}
              name="locale"
            >
              {routing.locales.map((supportedLocale) => (
                <option key={supportedLocale} value={supportedLocale}>
                  {localeNames[supportedLocale] ?? supportedLocale}
                </option>
              ))}
            </select>
            <span className="text-muted-foreground block text-xs">{forms('localeHelp')}</span>
          </label>
          <button
            className="bg-primary text-primary-foreground rounded-md px-4 py-2.5 text-sm font-medium"
            type="submit"
          >
            {forms('save')}
          </button>
        </form>

        <aside className="bg-card space-y-5 rounded-2xl border p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">{navigation('account')}</h2>
            <p className="text-muted-foreground mt-1 text-sm">{forms('profileScope.contact')}</p>
          </div>
          <Contact
            label={columns('email')}
            value={user.email}
            verified={Boolean(user.emailVerifiedAt)}
            verifiedLabel={values('verified')}
            icon={<Mail className="size-4" aria-hidden="true" />}
          />
          <Link
            className="text-primary text-sm font-medium underline-offset-4 hover:underline"
            href={mePaths.securityEmail}
          >
            {navigation('security')} · {columns('email')}
          </Link>
          <Contact
            label={columns('phoneE164')}
            value={user.phoneE164}
            verified={Boolean(user.phoneVerifiedAt)}
            verifiedLabel={values('verified')}
            icon={<Phone className="size-4" aria-hidden="true" />}
          />
          <Link
            className="text-primary text-sm font-medium underline-offset-4 hover:underline"
            href={mePaths.securityPhone}
          >
            {navigation('security')} · {columns('phoneE164')}
          </Link>
          <div className="border-t pt-4">
            <Link
              className="text-primary inline-flex items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
              href={mePaths.securityMfa}
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              {navigation('security')}
            </Link>
          </div>
        </aside>
      </section>
    </main>
  );
}

function Contact({
  label,
  value,
  verified,
  verifiedLabel,
  icon,
}: {
  label: string;
  value: string | null;
  verified: boolean;
  verifiedLabel: string;
  icon: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-muted-foreground mt-0.5">{icon}</span>
      <div className="min-w-0">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="break-all text-sm font-medium">{value || '—'}</p>
        {verified && (
          <span className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
            <Check className="size-3" aria-hidden="true" />
            {verifiedLabel}
          </span>
        )}
      </div>
    </div>
  );
}
