/**
 * Rôle : **Flow de login** — orchestre le formulaire (`LoginForm`) avec
 * le hook réseau (`useLogin`). Gère :
 *
 *   - **Erreur initiale depuis l'URL** — si la page arrive avec
 *     `?error=<message>`, le flow affiche ce message immédiatement
 *     dans `<FormError>` (via le prop `initialError`). Cas typiques :
 *     session expirée (`?error=Session+expirée`), compte verrouillé,
 *     redirection depuis un BFF en échec, etc.
 *   - **Notice initiale depuis l'URL** — si la page arrive avec
 *     `?reset=1` (retour de password-reset), le flow affiche une
 *     bannière succès au-dessus du form (« Mot de passe mis à jour,
 *     reconnectez-vous »). Message déjà traduit par la page.
 *   - **Appel de la mutation** — `login.mutate({ ...formValues, orgSlug? })`.
 *     `orgSlug` n'est passé QUE si `organization` est fourni (login
 *     org-scoped). Sinon, login générique.
 *   - **MFA handoff** — sur 401 `auth.mfa_required`, le hook `useLogin`
 *     redirige automatiquement vers `/mfa?token=<challengeToken>`. Le
 *     flow IGNORE cette erreur côté UI (pas de bannière) pour éviter
 *     un flash de message avant la navigation.
 *   - **Validation 400** — l'`ApiError` complet est transmis pour
 *     afficher le détail backend et les erreurs par champ.
 *   - **Erreurs serveur (5xx)** — message générique traduit selon la
 *     langue active de la page.
 *   - **Autres erreurs** — message backend affiché dans le `<FormError>`.
 *   - **Session déjà active** — détectée côté Server Component (page
 *     parente avec `getSession()`), PAS dans le flow. Le flow suppose
 *     qu'il est monté dans un contexte non authentifié.
 *
 * **Cycle de vie de l'erreur** :
 *
 *   1. **Mount** — `error` initialisé à `initialError ?? null` (depuis
 *      `?error=`). `notice` initialisé à `initialNotice ?? null`
 *      (depuis `?reset=1`).
 *   2. **Submit** — `setError(null)` + `setNotice(null)` AVANT
 *      `login.mutate()`. Évite qu'un ancien message reste affiché
 *      pendant la nouvelle tentative.
 *   3. **Mutation échoue** — `onError` (callback hook) →
 *      un message traduit pour les 5xx ; les identifiants invalides
 *      sont transmis sous forme de code pour une traduction
 *      contextualisée au canal actif ; les autres utilisent le
 *      message backend.
 *      Remplace l'ancien état.
 *   4. **Mutation réussit** — le hook navigue (`router.push`), le
 *      flow est démonté, l'état est GC.
 *
 * ⚠️ **PAS de `useEffect` pour synchroniser `initialError`** — les
 *    props sont utilisées UNIQUEMENT comme état initial. React ne
 *    monte le flow qu'une fois par navigation (route change). Si le
 *    même flow est re-rendu sans changement de route, `initialError`
 *    ne doit PAS écraser l'erreur courante (sinon l'utilisateur qui
 *    tape du texte verrait son erreur précédente réapparaître).
 *
 * ⚠️ **PAS de nettoyage de l'URL** — on laisse `?error=` / `?reset=`
 *    dans l'URL. Raison : si l'utilisateur recharge la page, le
 *    message réapparaît (comportement attendu — c'est l'info qu'il
 *    voulait voir). Un nettoyage casserait cette UX.
 *
 * ⚠️ **`initialNotice` — traduit par la page** — le flow reçoit une
 *    chaîne DÉJÀ traduite (ex. « Mot de passe mis à jour »), pas un
 *    code i18n. La page a accès à `getTranslations()` côté serveur,
 *    c'est son rôle. Le flow ne connaît PAS les namespaces i18n.
 *
 * ⚠️ **Bannière notice vs erreur** — la notice (succès) est rendue
 *    DANS le flow, au-dessus du form, avec un style `emerald`
 *    (succès). L'erreur est rendue DANS le form via
 *    `<FormError error={error} />` (style `destructive`). Les deux
 *    ne s'affichent JAMAIS simultanément : `{notice && !error && …}`.
 *
 * ⚠️ **PAS de redirection post-login dans le flow** — `useLogin` gère
 *    déjà les `router.push('/')` ou `router.push('/me/organizations')`
 *    (cas `needsOnboarding`) dans son `onSuccess`. Le flow n'a PAS à
 *    re-router.
 *
 * ⚠️ **Lecture des paramètres initiale côté Server Component** —
 *    la page fournit `?error=` / `?reset=` / `?oauth_error=` en props.
 *    Seul le contact du lien forgot-password est sérialisé par le form
 *    dans l'URL de récupération.
 *
 * ⚠️ **`react-hook-form` — PAS utilisé** — la validation est faite
 *    backend (Zod + ZodValidationPipe). Le flow transmet les valeurs
 *    brutes au hook. Un `LoginFormValues` avec `email: ''` (ou
 *    `phoneE164: ''`) serait rejeté 400 par le backend — le form
 *    empêche déjà ce cas via `canSubmit` (bouton disabled).
 *
 * Dépend de :
 *   - `next/navigation` (`useRouter`)
 *   - `next-intl` (`useTranslations`)
 *   - `react` (`useState`, `useCallback`)
 *   - `@/components/auth/login-form` (`LoginForm`, `LoginFormValues`)
 *   - `@/features/auth/hooks/auth/use-login` (`useLogin`)
 *   - `@/lib/api/errors` (`toApiError`, `getErrorCode`,
 *     `getErrorMessage`, `ErrorCode`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/login/page.tsx`
 *   - `app/[locale]/(auth)/login/[slug]/page.tsx`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions)
 *   - `0024_organization_marketplace` (login org-scoped)
 */

'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { PublicOrganizationLookup } from '@workspace/contracts';

import type { FormErrorValue } from '@/components/form/form-error';
import { LoginForm, type LoginFormValues } from '@/components/auth/login-form';
import { useLogin } from '@/features/auth/hooks/auth/use-login';
import { ErrorCode, getErrorCode, getErrorMessage, toApiError } from '@/lib/api/errors';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<LoginFlow>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — le flow est monté
 *    dans 2 pages différentes (login générique et org-scoped). Chaque
 *    prop doit être auto-documentée pour que le caller sache
 *    exactement quoi passer.
 */
export interface LoginFlowProps {
  /**
   * Organisation cible — `PublicOrganizationLookup` chargée par la
   * page Server Component (`app/[locale]/(auth)/login/[slug]/page.tsx`).
   *
   * ⚠️ **PAS de `slug` en prop** — la page reçoit le slug de l'URL,
   *    charge l'organization via `getLookup(slug)`, puis passe
   *    l'OBJET au flow. Le flow ne re-résout PAS le slug (pas de
   *    fetch redondant).
   *
   * ⚠️ **`undefined` = login générique** — pas de contexte org, le
   *    backend crée une session sans `organization_id` initial.
   */
  organization?: PublicOrganizationLookup;

  /**
   * Message d'erreur à afficher IMMÉDIATEMENT au mount, avant toute
   * interaction. Provient de `?error=<message>` dans l'URL (déjà
   * décodé par Next.js `searchParams`).
   *
   * ⚠️ **Doit être un message LISIBLE** — pas un code backend
   *    (`auth.session_required`). La page qui redirige vers
   *    `/login?error=…` est responsable de fournir un message
   *    compréhensible (URL-encodé).
   *
   * ⚠️ **`null` / `undefined` = pas d'erreur initiale** — l'état
   *    `error` du flow démarre à `null`, aucune bannière affichée.
   *
   * ⚠️ **Effacé au submit** — `setError(null)` AVANT
   *    `login.mutate()`. L'erreur n'est donc pas "collante" — elle
   *    disparaît dès que l'utilisateur retente sa chance.
   */
  initialError?: string | null;

  /**
   * Message de succès à afficher IMMÉDIATEMENT au mount (au-dessus
   * du form). Provient de `?reset=1` dans l'URL (retour de
   * password-reset).
   *
   * ⚠️ **DÉJÀ TRADUIT par la page** — le flow ne connaît PAS les
   *    namespaces i18n. La page utilise `getTranslations()` (server)
   *    pour résoudre `auth.login.resetSuccess` → « Mot de passe mis
   *    à jour, reconnectez-vous » et passe la chaîne finale.
   *
   * ⚠️ **`null` / `undefined` = pas de notice** — le bandeau succès
   *    n'est pas rendu.
   *
   * ⚠️ **Effacé au submit** — `setNotice(null)` AVANT
   *    `login.mutate()`, comme l'erreur.
   *
   * ⚠️ **Masqué si `error` non-null** — la priorité visuelle va à
   *    l'erreur (`{notice && !error && …}`). Un utilisateur qui
   *    arrive avec un `?reset=1` puis commet une erreur de saisie
   *    ne voit QUE l'erreur, pas les 2 messages empilés.
   */
  initialNotice?: string | null;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Flow de login complet.
 *
 * @example Login générique — pas d'erreur initiale
 *   ```tsx
 *   // app/[locale]/(auth)/login/page.tsx
 *   <LoginFlow />
 *   ```
 *
 * @example Login générique — erreur passée en URL
 *   ```tsx
 *   // URL: /login?error=Session+expir%C3%A9e
 *   <LoginFlow initialError="Session expirée" />
 *   ```
 *
 * @example Login org-scoped — notice de reset
 *   ```tsx
 *   // URL: /login/acme-cm?reset=1
 *   <LoginFlow
 *     organization={org}
 *     initialNotice="Mot de passe mis à jour, reconnectez-vous"
 *   />
 *   ```
 */
export function LoginFlow({
  organization,
  initialError = null,
  initialNotice = null,
}: LoginFlowProps) {
  const router = useRouter();
  const apiErrorsT = useTranslations('apiErrors');

  // ══════════════════════════════════════════════════════════════════════════
  // STATE — initialisé depuis les props (URL)
  // ══════════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **`useState(initialError)`** — l'état démarre avec la valeur
  //    passée par la page. Après le premier mount, `initialError`
  //    n'est PLUS lu (React ne synchronise pas les props vers l'état
  //    sans `useEffect`). C'est VOULU : le flow ne doit PAS écraser
  //    l'erreur courante si la prop change sans navigation (rare).
  //
  // ⚠️ **Sur submit → clear** — l'utilisateur qui retente sa chance
  //    efface l'erreur initiale. Sinon elle resterait collée au form
  //    jusqu'à un changement d'URL (confus).
  const [error, setError] = useState<FormErrorValue>(initialError);
  const [notice, setNotice] = useState<string | null>(initialNotice);

  // ══════════════════════════════════════════════════════════════════════════
  // HOOK — useLogin (mutation + MFA handoff + redirect post-success)
  // ══════════════════════════════════════════════════════════════════════════

  const login = useLogin({
    /**
     * Sur erreur :
     *   - **MFA requise** — IGNORÉE (le hook redirige vers `/mfa?token=`).
     *     Afficher une bannière créerait un flash avant la navigation.
     *   - **Validation 400** — l'`ApiError` complet est transmis pour
     *     afficher le détail backend et les erreurs par champ.
     *   - **Erreurs serveur (5xx)** — message générique localisé selon
     *     la langue active de la page.
     *   - **Autres erreurs** — message inline via `<FormError>`.
     *     Remplace l'état courant (y compris `initialError`).
     */
    onError: (err) => {
      const apiErr = toApiError(err);
      const code = getErrorCode(apiErr);

      // MFA — le hook redirige, on n'affiche rien côté flow.
      if (code === ErrorCode.AUTH_MFA_REQUIRED) {
        return;
      }

      // ← AJOUTER : pending verification — le hook redirige vers
      //              /verify, on n'affiche rien.
      if (code === ErrorCode.AUTH_PENDING_VERIFICATION) {
        return;
      }

      // Ne pas afficher de titre HTTP générique, souvent anglais.
      if (apiErr.status >= 500) {
        setError(apiErrorsT('serviceUnavailable'));
      } else if (apiErr.status === 400) {
        setError(apiErr.problem.errors?.length ? apiErr : apiErrorsT('requestNotProcessed'));
      } else if (code === ErrorCode.AUTH_INVALID_CREDENTIALS) {
        setError(code);
      } else {
        setError(getErrorMessage(apiErr));
      }
    },
  });

  // ══════════════════════════════════════════════════════════════════════════
  // HANDLERS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Soumission du form — reset erreur + notice, appelle la mutation.
   *
   * ⚠️ **`orgSlug` conditionnel** — passé UNIQUEMENT si `organization`
   *    est présent (login org-scoped). Le hook choisit alors
   *    `authApi.loginByOrg(orgSlug, body)` au lieu de `authApi.login(body)`.
   *
   * ⚠️ **`setError(null)` + `setNotice(null)`** — efface les messages
   *    d'URL. L'utilisateur retente, on ne veut pas garder un message
   *    potentiellement obsolète pendant la nouvelle requête.
   */
  const handleSubmit = useCallback(
    (values: LoginFormValues) => {
      setError(null);
      setNotice(null);
      login.mutate({
        ...values,
        ...(organization ? { orgSlug: organization.slug } : {}),
      });
    },
    [login, organization],
  );

  const handleDismissError = useCallback(() => {
    setError(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('error');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  /**
   * « Mot de passe oublié ? » — redirige vers `/password/forgot` en
   * préservant le contact actuellement sélectionné si l'utilisateur
   * l'avait déjà saisi.
   *
   * ⚠️ **`?email=` ou `?phone=` optionnel** — le flow de récupération
   *    initialise le canal et le champ depuis le paramètre correspondant.
   */
  const handleForgotPassword = useCallback(
    (contact: { email?: string; phoneE164?: string }) => {
      const params = new URLSearchParams();
      if (contact.email) params.set('email', contact.email);
      if (contact.phoneE164) params.set('phone', contact.phoneE164);
      const query = params.toString();
      router.push(`/password/forgot${query ? `?${query}` : ''}`);
    },
    [router],
  );

  // ══════════════════════════════════════════════════════════════════════════
  // RENDU
  // ══════════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **Wrapper `flex flex-col gap-4`** — permet d'empiler la
  //    notice (optionnelle) au-dessus du form sans casser le layout
  //    du form lui-même (qui a son propre `gap-8` interne).
  return (
    <div className="flex flex-col gap-4">
      {notice && !error && (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
        >
          {notice}
        </div>
      )}
      <LoginForm
        organization={organization}
        onSubmit={handleSubmit}
        isPending={login.isPending}
        error={error}
        onDismiss={handleDismissError}
        onForgotPassword={handleForgotPassword}
      />
    </div>
  );
}

LoginFlow.displayName = 'LoginFlow';
