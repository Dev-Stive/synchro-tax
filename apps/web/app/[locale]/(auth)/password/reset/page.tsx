/**
 * Rôle : Page étape 2 du password-reset (`/password/reset`) — saisie
 * du code OTP reçu à l'étape 1. Server Component — vérifie la
 * session, redirige si connecté, rend `<VerifyResetCodeFlow>` DANS
 * `<AuthSplitLayout variant="reset">`.
 *
 * **Metadata** — générée par `generateAuthMetadata({ locale, page:
 * 'resetPassword' })` :
 *   - `title: 'Vérification du code — GUC'`
 *   - `description` — lue depuis `auth.resetPassword.metadata.description`
 *   - `robots: { index: false }` — pas d'indexation SEO
 *
 * ⚠️ **`?email=` / `?phone=` lus PAR LE FLOW, pas par la page** —
 *    `VerifyResetCodeFlow` fait son propre `useSearchParams()` (wrappé
 *    dans `<Suspense>` côté flow) pour pré-remplir l'identifiant cible
 *    et éviter à l'utilisateur de le retaper. La page NE DOIT PAS
 *    lire `searchParams` — ça dupliquerait la logique et forcerait
 *    un `<Suspense>` page-level inutile.
 *
 * ⚠️ **Session déjà active → redirect `/{locale}`** — un utilisateur
 *    connecté qui arrive sur `/password/reset` (via lien email
 *    périmé, retour arrière) n'a rien à faire ici. Il connaît son
 *    mot de passe. Redirect propre évite la confusion.
 *
 * ⚠️ **Back button `← Retour`** — `backHref="/password/forgot"`
 *    fourni au split → l'utilisateur peut revenir à l'étape 1 s'il
 *    a perdu son code, s'est trompé d'email, ou n'a rien reçu.
 *
 * ⚠️ **`variant="reset"`** — même variant que `/password/new` (les
 *    2 pages partagent le même contexte visuel « reset password »).
 *    Le carousel affiche les mêmes témoignages (sécurité, rapidité).
 *
 * ⚠️ **Pas de lookup d'organisation** — le reset password est
 *    global à l'utilisateur (pas org-scoped). Pas de branding org
 *    dans le header, pas de `?org=` à lire.
 *
 * ⚠️ **Pas de guard `sessionStorage`** — l'étape 2 émet le
 *    `resetToken` en `sessionStorage` (kind `'password-reset-token'`),
 *    elle ne le consomme PAS. Le guard est fait à l'étape 3
 *    (`ResetPasswordFlow` — voir `/password/new`).
 *
 * Dépend de :
 *   - `next/navigation` (`redirect`)
 *   - `next` (`Metadata`)
 * - `@/lib/auth/session` (`getAuthenticatedHomePath`)
 *   - `@/lib/seo/auth-metadata` (`generateAuthMetadata`)
 *   - `@/i18n/routing` (`Locale`)
 *   - `@/components/auth/auth-split-layout` (`AuthSplitLayout`)
 *   - `@/features/auth/flows/verify-reset-code-flow`
 *     (`VerifyResetCodeFlow`)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges)
 *   - `0019_channels_security` (password_reset purpose, TTL challenge)
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { VerifyResetCodeFlow } from '@/features/auth/flows/verify-reset-code-flow';
import { getAuthenticatedHomePath } from '@/lib/auth/session';
import { generateAuthMetadata } from '@/lib/seo/auth-metadata';
import type { Locale } from '@/i18n/routing';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props des fonctions Next.js de cette page.
 *
 * ⚠️ **Pas de `searchParams`** — le flow enfant lit `?email=` /
 *    `?phone=` via son propre `useSearchParams()`. La page n'a
 *    aucun query param à parser.
 */
interface PageProps {
  /** `{ locale }` — segment `[locale]` de l'URL. */
  params: Promise<{ locale: string }>;
}

// ════════════════════════════════════════════════════════════════════════════
// METADATA
// ════════════════════════════════════════════════════════════════════════════

/**
 * Metadata de la page `/password/reset` — titre « Vérification du
 * code — GUC », pas d'indexation SEO.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return generateAuthMetadata({
    locale: locale as Locale,
    page: 'resetPassword',
  });
}

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

export default async function ResetPasswordPage({ params }: PageProps) {
  const { locale } = await params;

  // ── Session déjà active → redirect (reset inutile) ────────────────
  const homePath = await getAuthenticatedHomePath(locale);
  if (homePath) {
    redirect(`/${locale}${homePath}`);
  }

  // ── Rendu ─────────────────────────────────────────────────────────
  //
  // ⚠️ **`?email=` / `?phone=` lus par le flow** — `VerifyResetCodeFlow`
  //    fait son propre `useSearchParams()` (dans son `<Suspense>`).
  //    La page ne passe AUCUNE prop.
  return (
    <AuthSplitLayout variant="reset" backHref="/password/forgot">
      <VerifyResetCodeFlow />
    </AuthSplitLayout>
  );
}
