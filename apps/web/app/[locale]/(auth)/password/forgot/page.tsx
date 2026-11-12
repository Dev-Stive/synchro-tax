/**
 * Rôle : Page « Mot de passe oublié » (`/password/forgot`). Server
 * Component — vérifie la session, redirige si connecté, rend
 * `<ForgotPasswordFlow>` DANS `<AuthSplitLayout variant="forgot">`.
 *
 * **Metadata** — générée par `generateAuthMetadata({ locale, page:
 * 'forgotPassword' })` :
 *   - `title: 'Mot de passe oublié — GUC'`
 *   - `description` — lue depuis `auth.forgotPassword.metadata.description`
 *   - `robots: { index: false }` — pas d'indexation SEO
 *
 * ⚠️ **Session déjà active → redirect `/{locale}`** — un utilisateur
 *    connecté qui arrive sur `/password/forgot` (via lien email
 *    périmé, retour arrière) n'a rien à faire ici. Il connaît son
 *    mot de passe. Redirect propre évite la confusion.
 *
 * ⚠️ **Back button `← Retour`** — `backHref="/login"` fourni au
 *    split → l'utilisateur peut revenir au login s'il se souvient
 *    finalement de son mot de passe.
 *
 * ⚠️ **Aucun lookup d'organisation** — le reset password est
 *    global à l'utilisateur (pas org-scoped). Pas de branding org
 *    dans le header, pas de `?org=` à lire.
 *
 * ⚠️ **Pas de `<Suspense>`** — la page ne lit AUCUN `searchParams`
 *    (l'URL `/password/forgot` n'a pas de query à parser). Le flow
 *    enfant peut pré-remplir depuis `?email=` si présent, mais c'est
 *    son propre `useSearchParams()` (wrappé dans `<Suspense>` par
 *    le flow lui-même).
 *
 * ⚠️ **`variant="forgot"`** — influence le contenu du carousel
 *    (témoignages adaptés au contexte « mot de passe oublié » :
 *    empathie, sécurité, récupération rapide). Aujourd'hui les
 *    témoignages sont partagés entre variants (extensible plus
 *    tard côté `AuthTestimonialCarousel`).
 *
 * Dépend de :
 *   - `next/navigation` (`redirect`)
 *   - `next` (`Metadata`)
 * - `@/lib/auth/session` (`getAuthenticatedHomePath`)
 *   - `@/lib/seo/auth-metadata` (`generateAuthMetadata`)
 *   - `@/i18n/routing` (`Locale`)
 *   - `@/components/auth/auth-split-layout` (`AuthSplitLayout`)
 *   - `@/features/auth/flows/forgot-password-flow`
 *     (`ForgotPasswordFlow`)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges)
 *   - `0019_channels_security` (password_reset purpose, TTL challenge)
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AuthSplitLayout } from '@/components/auth/auth-split-layout';
import { ForgotPasswordFlow } from '@/features/auth/flows/forgot-password-flow';
import { getAuthenticatedHomePath } from '@/lib/auth/session';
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
}

// ════════════════════════════════════════════════════════════════════════════
// METADATA
// ════════════════════════════════════════════════════════════════════════════

/**
 * Metadata de la page `/password/forgot` — titre « Mot de passe
 * oublié — GUC », pas d'indexation SEO.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return generateAuthMetadata({
    locale: locale as Locale,
    page: 'forgotPassword',
  });
}

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

export default async function ForgotPasswordPage({ params }: PageProps) {
  const { locale } = await params;

  // ── Session déjà active → redirect (pas de reset nécessaire) ─────
  const homePath = await getAuthenticatedHomePath(locale);
  if (homePath) {
    redirect(`/${locale}${homePath}`);
  }

  // ── Rendu ─────────────────────────────────────────────────────────
  return (
    <AuthSplitLayout variant="forgot" backHref="/login">
      <ForgotPasswordFlow />
    </AuthSplitLayout>
  );
}
