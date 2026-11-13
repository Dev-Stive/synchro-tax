/**
 * Rôle : Page MFA challenge (`/mfa`). Lit `searchParams.token`
 * (challenge token émis par `POST /v1/auth/login` sur 401
 * `auth.mfa_required`), résout l'organisation si `?org=` présent,
 * puis rend `<MfaChallengeFlow>` DANS `<AuthSplitLayout variant="mfa">`.
 *
 * **Metadata** — générée par `generateAuthMetadata({ locale, page:
 * 'mfa' })` :
 *   - `title: 'Vérification en 2 étapes — GUC'`
 *   - `description` — lue depuis `auth.mfa.metadata.description`
 *   - `robots: { index: false }` — pas d'indexation SEO
 *
 * ⚠️ **Session déjà active → redirect `/`** — un utilisateur
 *    connecté ne peut pas être en attente de MFA. Cas anormal
 *    (double-tab, retour arrière) — redirect propre.
 *
 * ⚠️ **`?token=` absent → redirect `/login`** — sans challenge
 *    token, la page MFA n'a AUCUN moyen de valider le code. Le
 *    redirect est la seule action cohérente (l'utilisateur doit
 *    refaire le flow login → nouveau challenge).
 *
 * ⚠️ **`AuthSplitLayout variant="mfa"`** — le form MFA est rendu
 *    dans la colonne 1/3 (gauche par défaut), le carousel
 *    témoignages occupe la colonne 2/3 (droite). Le back button
 *    pointe vers `/login` — si l'utilisateur a perdu l'accès à son
 *    authenticator, il peut revenir au login.
 *
 * ⚠️ **`?org=slug` → lookup REST** — si le login était org-scoped,
 *    la page fetch `PublicOrganizationLookup` pour le branding. Si
 *    le lookup échoue, on continue sans branding (fallback silencieux
 *    — la vérification MFA reste possible).
 *
 * ⚠️ **Pas de `<Suspense>`** — `searchParams` est une prop Server
 *    Component résolue au rendu. Aucun hook client
 *    `useSearchParams()` dans la chaîne.
 *
 * Dépend de :
 *   - `next/navigation` (`redirect`)
 *   - `next` (`Metadata`)
 *   - `@/lib/api/server` (`serverRequest`)
 *   - `@/lib/auth/session` (`getAuthenticatedHomePath`)
 *   - `@/lib/seo/auth-metadata` (`generateAuthMetadata`)
 *   - `@/i18n/routing` (`Locale`)
 *   - `@/components/auth/auth-split-layout` (`AuthSplitLayout`)
 *   - `@/features/auth/flows/mfa-challenge-flow` (`MfaChallengeFlow`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, mfa_factors, user_sessions)
 *   - `0019_channels_security` (mfa_factors, rate limiting Redis)
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { MfaChallengeFlow } from '@/features/auth/flows/mfa-challenge-flow';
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
  /** `{ locale }` — segment `[locale]` de l'URL. */
  params: Promise<{ locale: string }>;
  /** Query string de l'URL (`?token=`, `?org=`). */
  searchParams: Promise<{
    /** Challenge token HMAC signé (TTL 5 min). Requis. */
    token?: string;
    /** Slug d'organisation pour le branding (optionnel). */
    org?: string;
  }>;
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Charge le branding minimal d'une organisation (endpoint public).
 *
 * ⚠️ **Erreur silencieuse → `null`** — si le lookup échoue, on
 *    continue sans branding. La vérification MFA reste possible.
 */
async function getOrganizationLookup(
  slug: string,
  locale: Locale,
): Promise<PublicOrganizationLookup | null> {
  try {
    return await serverRequest<PublicOrganizationLookup>(
      `/v1/organizations/marketplace/${encodeURIComponent(slug)}/lookup`,
      { locale, redirectOn401: false },
    );
  } catch {
    return null;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// METADATA
// ════════════════════════════════════════════════════════════════════════════

/**
 * Metadata de la page `/mfa` — titre « Vérification en 2 étapes —
 * GUC », pas d'indexation SEO.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return generateAuthMetadata({
    locale: locale as Locale,
    page: 'mfa',
  });
}

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

export default async function MfaChallengePage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const { token, org } = await searchParams;

  // ── Session déjà active → redirect (MFA inutile) ──────────────────
  const homePath = await getAuthenticatedHomePath(locale);
  if (homePath) {
    redirect(`/${locale}${homePath}`);
  }

  // ── Token absent → redirect `/login` (flow MFA impossible) ───────
  if (!token) {
    redirect(`/${locale}/login`);
  }

  // ── Organisation (si org-scoped) — branding best-effort ───────────
  const organization = org ? await getOrganizationLookup(org, locale as Locale) : null;

  // ── Rendu ─────────────────────────────────────────────────────────
  return (
    <AuthSplitLayout variant="mfa" backHref="/login">
      <MfaChallengeFlow challengeToken={token} organization={organization ?? undefined} />
    </AuthSplitLayout>
  );
}
