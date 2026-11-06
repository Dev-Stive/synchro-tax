/**
 * Rôle : Page de login **org-scoped** (`/login/<slug>`). Charge
 * l'organisation via `GET /v1/organizations/marketplace/:slug/lookup`,
 * puis rend `<AuthSplitLayout variant="login" organization={org}
 * backHref="/login">` contenant `<LoginFlow organization={org} />`
 * + `<OAuthFlow organization={org} />`.
 *
 * **Sources d'erreurs/notice** — mêmes que `/login` :
 *   - `?error=<message>` — message d'erreur URL-encodé.
 *   - `?reset=1` — flag de succès post password-reset.
 *   - `?oauth_error=<code>` — code d'erreur OAuth.
 *
 * **Metadata** — générée par `generateAuthMetadata({ locale, page:
 * 'login', organization })` :
 *   - `title: '<orgDisplayName> — Connexion — GUC'`
 *   - `description` — lue depuis `auth.login.metadata.description`
 *   - `openGraph.images` — utilise `organization.logoUrl` si présent
 *   - `robots: { index: false }` — pas d'indexation SEO
 *
 * ⚠️ **Org introuvable → `<OrganizationNotFound>` (pas `notFound()`)** —
 *    Un slug inconnu (faute de frappe, lien obsolète) affiche une
 *    page friendly avec un bouton « Retour au login » plutôt qu'un
 *    404 brut. Le layout `AuthSplitLayout` reste (carousel désactivé
 *    via `showCarousel={false}`) — cohérence visuelle préservée.
 *
 * ⚠️ **`getOrganizationLookup` cached via `React.cache()`** — la
 *    même requête est faite par `generateMetadata` ET par la page.
 *    Sans cache, 2 fetch HTTP identiques par navigation. Avec
 *    `React.cache()`, 1 seul fetch dédupliqué par requête.
 *
 * ⚠️ **Back button `← Retour`** — `backHref="/login"` fourni au
 *    split → l'utilisateur peut revenir au login générique. Utile
 *    si l'utilisateur arrive sur `/login/<slug>` par erreur.
 *
 * ⚠️ **Session déjà active → redirect** — AVANT le lookup org
 *    (pas de fetch inutile).
 *
 * ⚠️ **Pas de `bg-card` / padding** — le split fournit tout.
 *
 * Dépend de :
 *   - `next/navigation` (`redirect`)
 *   - `next` (`Metadata`)
 *   - `next-intl/server` (`getTranslations`)
 *   - `react` (`cache` — déduplication lookup entre metadata et page)
 *   - `@/lib/api/server` (`serverRequest`)
 *   - `@/lib/auth/session` (`getSession`)
 *   - `@/lib/seo/auth-metadata` (`generateAuthMetadata`)
 *   - `@/i18n/routing` (`Locale`)
 *   - `@/components/auth/auth-split-layout` (`AuthSplitLayout`)
 *   - `@/components/common/organization-not-found` (`OrganizationNotFound`)
 *   - `@/features/auth/flows/{login-flow,oauth-flow}`
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions)
 *   - `0024_organization_marketplace` (org-scoped login)
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { cache } from 'react';

import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { OrganizationNotFound } from '@/components/common/organization-not-found';
import { LoginFlow } from '@/features/auth/flows/login-flow';
import { OAuthFlow } from '@/features/auth/flows/oauth-flow';
import { serverRequest } from '@/lib/api/server';
import { getSession } from '@/lib/auth/session';
import { generateAuthMetadata } from '@/lib/seo/auth-metadata';
import type { Locale } from '@/i18n/routing';
import type { PublicOrganizationLookup } from '@workspace/contracts';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props des fonctions Next.js de cette page.
 */
interface PageProps {
  /** `{ locale, slug }` — segments `[locale]/[slug]` de l'URL. */
  params: Promise<{ locale: string; slug: string }>;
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
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Charge le branding d'une organisation (endpoint public), avec cache
 * par requête.
 *
 * ⚠️ **`cache()` React** — `generateMetadata` et la page appellent
 *    tous les deux `getOrganizationLookup(slug, locale)`. Sans ce
 *    cache, 2 fetch HTTP par navigation. Avec `cache()`, la 2ᵉ
 *    invocation retourne le résultat memoïsé (1 seul fetch).
 *
 * ⚠️ **Erreur silencieuse → `null`** — si le lookup échoue (slug
 *    obsolète, réseau, org non publiée), on retourne `null` et la
 *    page affiche `<OrganizationNotFound>`. Pas de fallback branding
 *    générique (le login org-scoped DOIT correspondre à l'org).
 */
const getOrganizationLookup = cache(
  async (slug: string, locale: Locale): Promise<PublicOrganizationLookup | null> => {
    try {
      return await serverRequest<PublicOrganizationLookup>(
        `/v1/organizations/marketplace/${encodeURIComponent(slug)}/lookup`,
        { locale, redirectOn401: false },
      );
    } catch {
      return null;
    }
  },
);

// ════════════════════════════════════════════════════════════════════════════
// METADATA
// ════════════════════════════════════════════════════════════════════════════

/**
 * Metadata de la page `/login/<slug>` — titre
 * `<orgDisplayName> — Connexion — GUC`, image OpenGraph = logo org
 * si présent, pas d'indexation SEO.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const organization = await getOrganizationLookup(slug, locale as Locale);

  return generateAuthMetadata({
    locale: locale as Locale,
    page: 'login',
    organization,
  });
}

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

export default async function OrgLoginPage({ params, searchParams }: PageProps) {
  const { locale, slug } = await params;
  const { error, oauth_error, reset } = await searchParams;

  // ── Session déjà active → redirect ────────────────────────────────
  const session = await getSession(locale);
  if (session) {
    redirect(`/${locale}`);
  }

  // ── Organisation — fetch (cached) ─────────────────────────────────
  const organization = await getOrganizationLookup(slug, locale as Locale);

  // ── Org introuvable → fallback friendly (pas un 404 brut) ────────
  if (!organization) {
    return (
      <AuthSplitLayout variant="login" backHref="/login" showCarousel={false}>
        <OrganizationNotFound slug={slug} backHref="/login" backLabel="Retour au login" />
      </AuthSplitLayout>
    );
  }

  // ── Notice reset (server-side) ────────────────────────────────────
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: 'auth.login',
  });
  const initialNotice = reset === '1' ? t('resetSuccess') : null;

  // ── Rendu ─────────────────────────────────────────────────────────
  return (
    <AuthSplitLayout variant="login" organization={organization} backHref="/login">
      <div className="space-y-8">
        <LoginFlow
          organization={organization}
          initialError={error ?? null}
          initialNotice={initialNotice}
        />
        <OAuthFlow organization={organization} oauthError={oauth_error ?? null} />
      </div>
    </AuthSplitLayout>
  );
}
