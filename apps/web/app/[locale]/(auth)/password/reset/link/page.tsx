/**
 * Rôle : Page publique **`/password/reset/verify?token=…`** — étape 2
 * du password-reset par lien email. Server Component — vérifie la
 * session (redirect si connecté), rend `<PasswordResetLinkFlow>`
 * DANS `<AuthSplitLayout variant="reset">`.
 *
 * **Metadata** — générée par `generateAuthMetadata({ locale, page:
 * 'resetPassword' })` :
 *   - `title: 'Vérification du code — GUC'` (même titre que
 *     `/password/reset` — étape 2 « vérification », que le code
 *     soit saisi OU le lien cliqué) ;
 *   - `description` — lue depuis
 *     `auth.resetPassword.metadata.description` ;
 *   - `robots: { index: false }` — pas d'indexation SEO.
 *
 * ⚠️ **HORS `/me/*`** — le proxy `/me/*` exige une session. Cette
 *    page est sous `(auth)` (public). L'URL générée par le backend
 *    (`{{resetUrl}}` dans `password-reset-code.html`) doit pointer
 *    ici (`/password/reset/verify?token=…`).
 *
 * ⚠️ **Session déjà active → redirect `/{locale}`** — un utilisateur
 *    connecté qui arrive sur cette page (lien email périmé, retour
 *    arrière) n'a rien à faire ici : il connaît son mot de passe.
 *    Redirect propre évite la confusion.
 *
 * ⚠️ **Pas de lecture `searchParams` ici** — le flow enfant
 *    (`PasswordResetLinkFlow`) fait son propre `useSearchParams()`.
 *    La page se contente de rendre le flow. Pas de `<Suspense>`
 *    nécessaire au niveau page (le flow wrappe son propre Suspense
 *    si besoin — TanStack Query n'en a pas besoin ici).
 *
 * ⚠️ **`backHref="/password/forgot"`** — l'utilisateur peut revenir
 *    à l'étape 1 s'il a perdu son lien, s'est trompé d'email, ou n'a
 *    rien reçu. Ce chemin est VISIBLE sans attendre que le token
 *    expire (10 min).
 *
 * ⚠️ **`variant="reset"`** — même variant que `/password/reset` et
 *    `/password/new` (les 3 pages partagent le même contexte visuel
 *    « reset password »). Le carousel affiche les mêmes témoignages
 *    (sécurité, rapidité).
 *
 * ⚠️ **Pas de lookup organisation** — le reset password est global
 *    à l'utilisateur (pas org-scoped). Pas de branding org dans le
 *    header, pas de `?org=` à lire.
 *
 * ⚠️ **Pas de guard `sessionStorage`** — cette page CONSOMME le
 *    token (étape 2) et produit le `resetToken` (stocké en
 *    `sessionStorage` kind `'password-reset-token'` par le flow
 *    enfant). Le guard (vérifier que `resetToken` existe) est fait
 *    à l'étape 3 (`ResetPasswordFlow` — voir `/password/new`).
 *
 * Dépend de :
 *   - `next/navigation` (`redirect`)
 *   - `next` (`Metadata`)
 * - `@/lib/auth/session` (`getAuthenticatedHomePath`)
 *   - `@/lib/seo/auth-metadata` (`generateAuthMetadata`)
 *   - `@/i18n/routing` (`Locale`)
 *   - `@/components/auth/auth-split-layout` (`AuthSplitLayout`)
 *   - `@/features/auth/flows/reset-link-password-flow`
 *     (`PasswordResetLinkFlow`)
 *
 * Utilisé par : routing Next.js (page file-system).
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges)
 *   - `0019_channels_security` (password_reset purpose, TTL challenge)
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { PasswordResetLinkFlow } from '@/features/auth/flows/reset-link-password-flow';
import { getAuthenticatedHomePath } from '@/lib/auth/session';
import { generateAuthMetadata } from '@/lib/seo/auth-metadata';
import type { Locale } from '@/i18n/routing';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props des fonctions Next.js de cette page.
 *
 * ⚠️ **Pas de `searchParams`** — le flow enfant lit `?token=` via
 *    `useSearchParams()`. La page n'a aucun query param à parser.
 */
interface PageProps {
  /** `{ locale }` — segment `[locale]` de l'URL. */
  params: Promise<{ locale: string }>;
}

// ════════════════════════════════════════════════════════════════════════════
// METADATA
// ════════════════════════════════════════════════════════════════════════════

/**
 * Metadata de la page `/password/reset/verify` — titre « Vérification
 * du code — GUC », pas d'indexation SEO.
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return generateAuthMetadata({
    locale: locale as Locale,
    page: 'resetPassword',
  });
}

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

export default async function PasswordResetVerifyPage({ params }: PageProps) {
  const { locale } = await params;

  // ── Session déjà active → redirect (reset inutile) ────────────────
  const homePath = await getAuthenticatedHomePath(locale);
  if (homePath) {
    redirect(`/${locale}${homePath}`);
  }

  // ── Rendu ─────────────────────────────────────────────────────────
  //
  // ⚠️ **`?token=` lu par le flow** — `PasswordResetLinkFlow` fait son
  //    propre `useSearchParams()`. La page ne passe AUCUNE prop.
  return (
    <AuthSplitLayout variant="reset" backHref="/password/forgot">
      <PasswordResetLinkFlow />
    </AuthSplitLayout>
  );
}
