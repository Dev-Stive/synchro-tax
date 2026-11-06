/**
 * Rôle : **Flow OAuth** — orchestre le `<OAuthButtons>` avec le hook
 * `useOAuthSignIn` (navigation browser) et l'affichage de l'erreur
 * `?oauth_error=` (retour du callback backend).
 *
 * **Contexte d'utilisation** — le flow est rendu par les pages login
 * et register (générique et org-scoped), EN DESSOUS du formulaire
 * email/password. Il ne remplace PAS le form — il le complète. Le
 * séparateur « ou continuer avec » du `<OAuthButtons>` crée la
 * cassure visuelle.
 *
 * **Traduction d'erreur** — le callback (`app/api/auth/callback/route.ts`)
 * redirige vers `/login?oauth_error=<code>` sur échec. La page
 * Server Component lit `searchParams.oauth_error` et le passe au
 * flow en prop `oauthError`. Le flow traduit le code en message
 * i18n et l'affiche via `<FormError>`, AU-DESSUS des boutons
 * (contextualisé).
 *
 * **4 codes d'erreur** émis par le callback :
 *      - `no_session` — cookie absent (URL hit direct, race condition) ;
 *      - `session_invalid` — backend a rejeté le cookie (401) ;
 *      - `backend_error` — backend en panne (5xx) ;
 *      - `unexpected` — erreur réseau/JSON invalide.
 *    Chacun a sa clé i18n `auth.oauth.errors.*`.
 *
 * ⚠️ **`useOAuthSignIn` — PAS une mutation** — le hook retourne une
 *    fonction de navigation browser (`window.location.href = …`).
 *    Aucun état client, aucun cache, aucune promesse. Le flow NE
 *    gère PAS de `pendingProvider` (la navigation pleine page
 *    décharge le composant en < 100ms — un spinner serait invisible).
 *
 * ⚠️ **`orgSlug` préservé** — si `organization` fourni (login/register
 *    org-scoped), le flow passe `{ org: organization.slug }` au
 *    hook. Le backend résout l'org et l'inclut dans le state OAuth
 *    → la session finale portera `organization_id = …` + le
 *    `needsOnboarding` applicable.
 *
 * ⚠️ **Aucun state local** — pas de `useState`, pas de
 *    `useCallback` complexe. Le flow est un wrapper léger entre
 *    la page, le hook, et le composant présentationnel.
 *
 * ⚠️ **`oauthError` — null-safe** — si `null` ou `undefined`,
 *    aucun `<FormError>` n'est rendu. Si le code est inconnu (backend
 *    en avance, nouvelle erreur), aucun message n'est affiché — pas
 *    de crash, pas de clé brute. Évolution future : log en dev.
 *
 * Dépend de :
 *   - `react` (`useCallback`)
 *   - `next-intl` (`useTranslations`)
 *   - `@/components/auth/oauth-buttons` (`OAuthButtons`)
 *   - `@/components/form/form-error` (`FormError`)
 *   - `@/features/auth/hooks/oauth/use-oauth` (`useOAuthSignIn`,
 *     `OAuthProvider`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/login/page.tsx`
 *   - `app/[locale]/(auth)/login/[slug]/page.tsx`
 *   - `app/[locale]/(auth)/register/page.tsx`
 *   - `app/[locale]/(auth)/register/[slug]/page.tsx`
 *
 * Migrations d'origine :
 *   - `0002_identity` (`oauth_identities`)
 *   - `0024_organization_marketplace` (org scoping via `?org=`)
 */

'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import type { PublicOrganizationLookup } from '@workspace/contracts';

import { OAuthButtons } from '@/components/auth/oauth-buttons';
import { FormError } from '@/components/form/form-error';
import { type OAuthProvider, useOAuthSignInWithState } from '@/features/auth/hooks/oauth/use-oauth';
import { AnimatePresence } from 'framer-motion';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<OAuthFlow>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — le flow est monté
 *    dans 4 pages différentes (login/register × générique/[slug]).
 *    Chaque prop doit être auto-documentée pour que le caller sache
 *    exactement quoi passer.
 */
export interface OAuthFlowProps {
  /**
   * Organisation cible — `PublicOrganizationLookup` chargée par la
   * page Server Component quand `?org=` (ou un slug de path) est
   * présent.
   *
   * ⚠️ **Effet** — si fourni, le hook `useOAuthSignIn` reçoit
   *    `{ org: organization.slug }`. Le backend inclut l'org dans
   *    le state OAuth → la session finale porte
   *    `organization_id = org.id` + `needsOnboarding` si le user
   *    n'est ni staff ni client de cette org.
   *
   * ⚠️ **`undefined` = OAuth générique** — pas d'org associée, la
   *    session créée n'a pas d'`organization_id` initial.
   */
  organization?: PublicOrganizationLookup;

  /**
   * Code d'erreur OAuth retourné par le callback backend —
   * transmis via `/login?oauth_error=<code>`.
   *
   * ⚠️ **4 valeurs connues** — `no_session`, `session_invalid`,
   *    `backend_error`, `unexpected`. Chacune a sa clé i18n
   *    `auth.oauth.errors.*` (voir `OAUTH_ERROR_KEYS`).
   *
   * ⚠️ **`null` / `undefined` = pas d'erreur** — aucun message
   *    affiché, les boutons fonctionnent normalement.
   *
   * ⚠️ **Code inconnu** — pas de message (échec silencieux). Cas
   *    impossible en pratique (le callback n'émet que 4 codes), mais
   *    défense en profondeur pour les évolutions backend.
   */
  oauthError?: string | null;

  /**
   * Classe CSS additionnelle sur le conteneur racine (`space-y-4`).
   * Utile pour ajuster le margin-top quand le flow est rendu après
   * un autre bloc (ex. `mt-8` après `LoginFlow`).
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Mapping code OAuth → clé i18n `auth.oauth.errors.*`.
 *
 * ⚠️ **Source de vérité des codes** — doit matcher les codes émis
 *    par `app/api/auth/callback/route.ts` (constante `ERROR_CODES`
 *    ou équivalent côté route handler).
 */
const OAUTH_ERROR_KEYS = {
  no_session: 'noSession',
  session_invalid: 'sessionInvalid',
  backend_error: 'backendError',
  unexpected: 'unexpected',
  oauth_disabled: 'disabled',
  provider_unknown: 'providerUnknown',
} as const;

type OAuthErrorKey = (typeof OAUTH_ERROR_KEYS)[keyof typeof OAUTH_ERROR_KEYS];

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Flow OAuth — erreur optionnelle + 3 boutons providers.
 *
 * @example Login générique (sans org)
 *   ```tsx
 *   <OAuthFlow oauthError={oauthError} />
 *   ```
 *
 * @example Login org-scoped (avec branding + org state)
 *   ```tsx
 *   <OAuthFlow organization={orgLookup} oauthError={oauthError} />
 *   ```
 */
export function OAuthFlow({ organization, oauthError, className }: OAuthFlowProps) {
  const t = useTranslations('auth.oauth.errors');
  const { signIn, pendingProvider } = useOAuthSignInWithState();
  const [dismissedError, setDismissedError] = useState<string | null>(null);

  // ── Résolution du message d'erreur (code → clé i18n → message) ────
  const errorKey: OAuthErrorKey | null =
    oauthError && oauthError in OAUTH_ERROR_KEYS
      ? OAUTH_ERROR_KEYS[oauthError as keyof typeof OAUTH_ERROR_KEYS]
      : null;

  const errorMessage =
    errorKey && t.has(errorKey as Parameters<typeof t>[0])
      ? t(errorKey as Parameters<typeof t>[0])
      : null;

  // ── Handler clic provider — navigation browser via hook ──────────
  //
  // ⚠️ **`org` optionnel** — si organization fourni, passé en option
  //    au hook qui l'inclut dans l'URL authorize. Sinon OAuth
  //    générique.
  //
  // ⚠️ **Pas de `setState`** — la navigation pleine page décharge le
  //    composant. Aucun pending à tracker.
  const handleProviderClick = useCallback(
    (provider: OAuthProvider) => {
      signIn(provider, organization ? { org: organization.slug } : undefined);
    },
    [signIn, organization],
  );

  const onDismiss = useCallback(() => {
    setDismissedError(oauthError ?? null);
    const url = new URL(window.location.href);
    url.searchParams.delete('oauth_error');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, [oauthError]);

  return (
    <div className={className}>
      <AnimatePresence initial={false}>
        {errorMessage && dismissedError !== oauthError && (
          <FormError error={errorMessage} className="mb-4" onDismiss={onDismiss} />
        )}
      </AnimatePresence>

      <OAuthButtons
        onProviderClick={handleProviderClick}
        pendingProvider={pendingProvider ?? undefined}
      />
    </div>
  );
}

OAuthFlow.displayName = 'OAuthFlow';
