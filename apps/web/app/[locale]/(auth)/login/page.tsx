/**
 * Rôle : Page de login **générique** (`/login`). Server Component —
 * vérifie la session, redirige si connecté, puis rend
 * `<AuthSplitLayout variant="login">` contenant `<LoginFlow>` +
 * `<OAuthFlow>`.
 *
 * **Sources d'erreurs initiales** :
 *
 *   - **`?error=<message>`** — message d'erreur URL-encodé, transmis
 *     par un redirect (session expirée depuis un guard serveur,
 *     redirection depuis un BFF en échec, etc.). La page le décode
 *     (Next.js `searchParams` le fait déjà) et le passe à
 *     `<LoginFlow initialError={error} />`.
 *
 *   - **`?reset=1`** — flag de succès (retour de password-reset). La
 *     page traduit `auth.login.resetSuccess` et le passe à
 *     `<LoginFlow initialNotice={notice} />`.
 *
 *   - **`?oauth_error=<code>`** — code d'erreur du callback OAuth.
 *     Passé à `<OAuthFlow oauthError={code} />`.
 *
 * **Metadata** — générée par `generateAuthMetadata({ locale, page: 'login' })`.
 *   - `title: 'Connexion — GUC'`
 *   - `description` — lue depuis `auth.login.metadata.description`
 *   - `robots: { index: false }` — pas d'indexation SEO
 *
 * ⚠️ **Pas de `bg-card` / padding / `min-h-svh`** — `<AuthSplitLayout>`
 *    fournit `bg-card rounded-2xl p-6 lg:p-8` + `bg-muted/30 flex-1
 *    p-3 lg:p-4`. La page est VIDE en chrome. Un `bg-card` ici
 *    créerait une double card dans le split.
 *
 * ⚠️ **Pas de `<Suspense>`** — `searchParams` est une prop Server
 *    Component, résolue au rendu. Pas de `useSearchParams()` client.
 *
 * ⚠️ **Session déjà active → redirect** — avant même de lire
 *    `searchParams`.
 *
 * ⚠️ **Layout — 2 flows empilés** — `<LoginFlow>` (form) +
 *    `<OAuthFlow>` (boutons providers), séparés par `space-y-8`
 *    du caller (AuthSplitLayout n'a pas de gap entre children).
 *
 * Dépend de :
 *   - `next/navigation` (`redirect`)
 *   - `next` (`Metadata`)
 *   - `next-intl/server` (`getTranslations` — notice de reset)
 *   - `@/lib/auth/session` (`getSession`)
 *   - `@/lib/seo/auth-metadata` (`generateAuthMetadata`)
 *   - `@/i18n/routing` (`Locale`)
 *   - `@/components/auth/auth-split-layout` (`AuthSplitLayout`)
 *   - `@/features/auth/flows/{login-flow,oauth-flow}`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions)
 *   - `0024_organization_marketplace` (login org-scoped)
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { LoginFlow } from '@/features/auth/flows/login-flow';
import { OAuthFlow } from '@/features/auth/flows/oauth-flow';
import { getSession } from '@/lib/auth/session';
import { generateAuthMetadata } from '@/lib/seo/auth-metadata';
import type { Locale } from '@/i18n/routing';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props des fonctions Next.js de cette page.
 */
interface PageProps {
  /** `{ locale }` — segment `[locale]` de l'URL. */
  params: Promise<{ locale: string }>;
  /** Query string de l'URL (`?error=`, `?reset=`, `?oauth_error=`). */
  searchParams: Promise<{
    /** Message d'erreur URL-encodé (déjà décodé par Next.js). */
    error?: string;
    /** Code d'erreur OAuth retourné par le callback BFF. */
    oauth_error?: string;
    /** Flag `reset=1` pour la notice post password-reset. */
    reset?: string;
  }>;
}

// ════════════════════════════════════════════════════════════════════════════
// METADATA
// ════════════════════════════════════════════════════════════════════════════

/**
 * Metadata de la page `/login` — titre « Connexion — GUC », pas
 * d'indexation SEO.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return generateAuthMetadata({
    locale: locale as Locale,
    page: 'login',
  });
}

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

export default async function LoginPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const { error, oauth_error, reset } = await searchParams;

  // ── Session déjà active → redirect ────────────────────────────────
  const session = await getSession(locale);
  if (session) {
    redirect(`/${locale}`);
  }

  // ── Notice reset (server-side) ────────────────────────────────────
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: 'auth.login',
  });
  const initialNotice = reset === '1' ? t('resetSuccess') : null;

  // ── Rendu ─────────────────────────────────────────────────────────
  return (
    <AuthSplitLayout variant="login">
      <div className="space-y-8">
        <LoginFlow initialError={error ?? null} initialNotice={initialNotice} />
        <OAuthFlow oauthError={oauth_error ?? null} />
      </div>
    </AuthSplitLayout>
  );
}
