/**
 * Rôle : Page d'inscription **org-scoped** (`/register/<slug>`). Charge
 * l'organisation via `GET /v1/organizations/marketplace/:slug/lookup`,
 * puis rend `<AuthSplitLayout variant="register" organization={org}
 * backHref="/register">` contenant `<RegisterFlow organization={org} />`
 * + `<OAuthFlow organization={org} />`.
 *
 * **Sources d'erreurs/notice** — mêmes que `/register` :
 *   - `?oauth_error=<code>` — code d'erreur OAuth.
 *
 * **Metadata** — générée par `generateAuthMetadata({ locale, page:
 * 'register', organization })` :
 *   - `title: '<orgDisplayName> — Inscription — GUC'`
 *   - `description` — lue depuis `auth.register.metadata.description`
 *   - `openGraph.images` — utilise `organization.logoUrl` si présent
 *   - `robots: { index: false }` — pas d'indexation SEO
 *
 * ⚠️ **Org introuvable → `<OrganizationNotFound>`** — Un slug inconnu
 *    (faute de frappe, lien obsolète) affiche une page friendly avec
 *    un bouton « Retour à l'inscription » plutôt qu'un 404 brut ou un
 *    fallback debug (qui n'a sa place qu'en dev). Le layout reste
 *    (carousel désactivé via `showCarousel={false}`) — cohérence
 *    visuelle préservée.
 *
 * ⚠️ **`getOrganizationLookup` cached via `React.cache()`** — la
 *    même requête est faite par `generateMetadata` ET par la page.
 *    Sans cache, 2 fetch HTTP identiques par navigation. Avec
 *    `React.cache()`, 1 seul fetch dédupliqué par requête.
 *
 * ⚠️ **Back button `← Retour`** — `backHref="/register"` fourni au
 *    split → l'utilisateur peut revenir à l'inscription générique.
 *    Utile si l'utilisateur arrive sur `/register/<slug>` par erreur.
 *
 * ⚠️ **Session déjà active → redirect** — AVANT le lookup org
 *    (pas de fetch inutile).
 *
 * ⚠️ **`oauth_error` dans `searchParams`, PAS `params`** — la version
 *    précédente avait `oauth_error` dans `params` (bug — TypeScript
 *    ne le détectait pas car `params` était typé large). Corrigé ici.
 *
 * ⚠️ **Pas de `bg-card` / padding / `min-h-svh`** — le split fournit
 *    tout. Un `bg-card` ici créerait une double card.
 *
 * Dépend de :
 *   - `next/navigation` (`redirect`)
 *   - `next` (`Metadata`)
 *   - `react` (`cache` — déduplication lookup entre metadata et page)
 *   - `@/lib/api/server` (`serverRequest`)
 * - `@/lib/auth/session` (`getAuthenticatedHomePath`)
 *   - `@/lib/seo/auth-metadata` (`generateAuthMetadata`)
 *   - `@/i18n/routing` (`Locale`)
 *   - `@/components/auth/auth-split-layout` (`AuthSplitLayout`)
 *   - `@/components/common/organization-not-found` (`OrganizationNotFound`)
 *   - `@/features/auth/flows/{register-flow,oauth-flow}`
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions, user_consents)
 *   - `0024_organization_marketplace` (register org-scoped)
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { OrganizationNotFound } from '@/components/common/organization-not-found';
import { RegisterFlow } from '@/features/auth/flows/register-flow';
import { OAuthFlow } from '@/features/auth/flows/oauth-flow';
import { serverRequest } from '@/lib/api/server';
import { getAuthenticatedHomePath } from '@/lib/auth/session';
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
  /** Query string de l'URL (`?oauth_error=`). */
  searchParams: Promise<{
    /** Code d'erreur OAuth retourné par le callback BFF. */
    oauth_error?: string;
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
 *    générique (le register org-scoped DOIT correspondre à l'org).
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
 * Metadata de la page `/register/<slug>` — titre
 * `<orgDisplayName> — Inscription — GUC`, image OpenGraph = logo org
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
    page: 'register',
    organization,
  });
}

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

export default async function OrgRegisterPage({ params, searchParams }: PageProps) {
  const { locale, slug } = await params;
  const { oauth_error } = await searchParams;

  // ── Session déjà active → redirect ────────────────────────────────
  const homePath = await getAuthenticatedHomePath(locale);
  if (homePath) {
    redirect(`/${locale}${homePath}`);
  }

  // ── Organisation — fetch (cached) ─────────────────────────────────
  const organization = await getOrganizationLookup(slug, locale as Locale);

  // ── Org introuvable → fallback friendly (pas un 404 brut) ────────
  if (!organization) {
    return (
      <AuthSplitLayout variant="register" backHref="/register" showCarousel={false}>
        <OrganizationNotFound slug={slug} backHref="/register" backLabel="Retour à l'inscription" />
      </AuthSplitLayout>
    );
  }

  // ── Rendu ─────────────────────────────────────────────────────────
  return (
    <AuthSplitLayout variant="register" organization={organization} backHref="/register">
      <div className="space-y-8">
        <RegisterFlow organization={organization} />
        <OAuthFlow organization={organization} oauthError={oauth_error ?? null} />
      </div>
    </AuthSplitLayout>
  );
}
