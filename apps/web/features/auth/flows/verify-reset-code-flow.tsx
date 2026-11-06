/**
 * Rôle : **Orchestrateur étape 2** du flow password-reset. Enveloppe
 * `<VerifyResetCodeForm>` et délègue à `usePasswordResetVerifyCode` +
 * `usePasswordResetResend`.
 *
 * **Séquence** :
 *   1. **Session guard STRICT** — lit `password-reset-code` depuis
 *      `sessionStorage` (créée par l'étape 1 — `password-reset-request-flow.tsx`).
 *      **Si aucune session valide → redirect `/password/forgot`**,
 *      même si l'URL contient `?email=` ou `?phone=`. Le form NE
 *      S'AFFICHE JAMAIS sans preuve qu'un challenge a été émis.
 *   2. Rend `<VerifyResetCodeForm>` avec contact, countdown
 *      (`challengeExpiresAt`), cooldown resend (`resendAvailableAt`),
 *      et `onResend` (toujours passé).
 *   3. Sur submit → `verify.mutate({ email|phone, code })`.
 *   4. Sur succès → clear `password-reset-code`, store
 *      `password-reset-token`, redirect `/password/new`.
 *   5. Sur resend → `resend.mutate({ email|phone })`, met à jour
 *      `resendAvailableAt` en session.
 *   6. Sur erreur → `err.problem.detail` affiché dans le form.
 *
 * **Pourquoi pas de fallback URL** :
 *
 *   - **Preuve d'émission obligatoire** — le form de saisie de code
 *     n'a de sens QUE si un code a été envoyé par le backend. La
 *     session storage (`password-reset-code`) est la SEULE preuve
 *     fiable qu'un challenge a été créé.
 *   - **URL forgeable** — `?email=victim@example.com` est trivialement
 *     modifiable par l'utilisateur. L'afficher sans validation
 *     laisserait croire qu'un code a été envoyé, alors que le backend
 *     n'en a jamais créé. Le user perdrait son temps à taper un code
 *     qui ne correspond à rien → confusion + mauvaise UX.
 *   - **Anti-énumération stricte** — un attaquant ne peut PAS sonder
 *     l'état d'un compte en visitant `/password/reset?email=X` : le
 *     redirect immédiat cache si un challenge existe ou non.
 *
 * ⚠️ **Params URL préservés dans le redirect** — si l'URL contient
 *    `?email=` ou `?phone=`, le redirect vers `/password/forgot` les
 *    conserve (pré-remplissage étape 1). L'utilisateur qui a un
 *    vieux lien (`/password/reset?email=X`) arrive sur `/password/forgot`
 *    avec l'email déjà tapé — il n'a qu'à cliquer « Envoyer ».
 *
 * ⚠️ **Le resetToken N'EST PAS dans l'URL** — il transite via
 *    `sessionStorage` (kind `'password-reset-token'`). Un `router.back()`
 *    depuis `/password/new` vers `/password/reset` nécessite une
 *    NOUVELLE session `password-reset-code` (le code a été consommé
 *    à l'étape 2). Comportement attendu : le user doit refaire
 *    `/password/forgot` → `/password/reset` → `/password/new`.
 *
 * ⚠️ **Clear `password-reset-code` AVANT redirect** — `onSuccess`
 *    clear la session code PUIS store la session token. Résultat :
 *    un `router.back()` post-étape 2 → redirect `/password/forgot`
 *    (session code absente), pas de rejeu possible.
 *
 * ⚠️ **Pas de `redirect()` Next.js** — le flow est un Client
 *    Component (`'use client'`), utilise `useRouter().push()` /
 *    `replace()`.
 *
 * ⚠️ **Erreurs relayées au form** — le flow ne redirige PAS sur
 *    `auth.challenge_invalid` (retry possible) ni sur
 *    `auth.challenge_attempts_exceeded` (le user doit pouvoir
 *    réessayer ou cliquer sur Renvoyer → cooldown). Seule la
 *    session storage absente déclenche un redirect (`/password/forgot`).
 *
 * ⚠️ **IsReady state** — au premier render, la session n'est pas
 *    encore lue (SSR). On affiche un loader tant que
 *    `readChallengeSession` n'a pas tourné côté client. Évite un
 *    flash de form vide (ou un flash de redirect avant que le
 *    `useEffect` ne s'exécute).
 *
 * Dépend de :
 *   - `next/navigation` (`useRouter`, `useSearchParams`)
 *   - `react` (`useCallback`, `useEffect`, `useMemo`, `useState`)
 *   - `@/lib/auth/challenge`
 *     (`readChallengeSession`, `storeChallengeSession`,
 *     `clearChallengeSession`, `PasswordResetCodeChallenge`)
 *   - `@/features/auth/hooks/auth/use-password-reset`
 *     (`usePasswordResetVerifyCode`, `usePasswordResetResend`)
 *   - `@/components/auth/verify-reset-code-form`
 *   - `@/components/common/loading` (`Loading`)
 *   - `@/lib/api/errors` (`toApiError`, `getErrorMessage`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/password/reset/page.tsx`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges)
 *   - `0019_channels_security` (password_reset purpose, TTL challenge)
 */

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import type { FormErrorValue } from '@/components/form/form-error';
import { VerifyResetCodeForm } from '@/components/auth/verify-reset-code-form';
import { Loading } from '@/components/common/loading';
import {
  usePasswordResetResend,
  usePasswordResetVerifyCode,
} from '@/features/auth/hooks/auth/use-password-reset';
import {
  clearChallengeSession,
  readChallengeSession,
  storeChallengeSession,
  type PasswordResetCodeChallenge,
} from '@/lib/auth/challenge';
import { toApiError } from '@/lib/api/errors';

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Flow étape 2 — session guard strict, countdown, resend.
 *
 * @example Cas nominal (session présente)
 *   ```tsx
 *   // La session `password-reset-code` a été créée par l'étape 1
 *   <VerifyResetCodeFlow />
 *   ```
 *
 * @example URL directe sans session (redirect automatique)
 *   ```tsx
 *   // /password/reset?email=amina@example.cm
 *   // → redirect /password/forgot?email=amina@example.cm (pré-rempli)
 *   ```
 */
export function VerifyResetCodeFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // ── URL params (pré-remplissage redirect, PAS fallback form) ──────
  //
  // ⚠️ **Utilisés UNIQUEMENT pour le redirect `/password/forgot`** —
  //    jamais pour afficher le form. Voir section SESSION GUARD.
  const urlEmail = searchParams.get('email') ?? undefined;
  const urlPhone = searchParams.get('phone') ?? undefined;

  // ── State ─────────────────────────────────────────────────────────
  const [error, setError] = useState<FormErrorValue>(null);
  const [challenge, setChallenge] = useState<PasswordResetCodeChallenge | null>(null);
  const [isBooting, setIsBooting] = useState(true);

  // ══════════════════════════════════════════════════════════════════════════
  // SESSION GUARD STRICT
  // ══════════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **Une seule source de vérité** — `readChallengeSession` valide
  //    TTL + kind. Si `null` → redirect IMMÉDIAT vers `/password/forgot`.
  //    L'URL n'est JAMAIS utilisée pour afficher le form.
  //
  // ⚠️ **Params URL préservés** — si l'utilisateur a un vieux lien
  //    `/password/reset?email=X`, on redirige vers `/password/forgot?email=X`
  //    (email pré-rempli à l'étape 1). UX : il n'a qu'à cliquer
  //    « Envoyer ».
  useEffect(() => {
    const session = readChallengeSession('password-reset-code');
    if (session) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setChallenge(session);
      setIsBooting(false);
      return;
    }

    // ── Aucune session valide → redirect étape 1 ──────────────────
    //
    // ⚠️ **Params URL préservés** — si présents, on les reporte dans
    //    la query string du redirect pour pré-remplir l'étape 1.
    //    Sinon, redirect vers `/password/forgot` nu.
    const params = new URLSearchParams();
    if (urlEmail) params.set('email', urlEmail);
    if (urlPhone) params.set('phone', urlPhone);
    const qs = params.toString();
    router.replace(qs ? `/password/forgot?${qs}` : '/password/forgot');
  }, [urlEmail, urlPhone, router]);

  // ══════════════════════════════════════════════════════════════════════════
  // RESEND HREF — pré-remplit le canal à l'étape 1 (utilisé si expiré)
  // ══════════════════════════════════════════════════════════════════════════
  const resendHref = useMemo(() => {
    if (!challenge) return '/password/forgot';
    const params = new URLSearchParams();
    if (challenge.contact.kind === 'email') {
      params.set('email', challenge.contact.value);
    } else {
      params.set('phone', challenge.contact.value);
    }
    return `/password/forgot?${params.toString()}`;
  }, [challenge]);

  // ══════════════════════════════════════════════════════════════════════════
  // HOOK — usePasswordResetVerifyCode (mutation + redirect étape 3)
  // ══════════════════════════════════════════════════════════════════════════
  const verify = usePasswordResetVerifyCode({
    onSuccess: (data) => {
      // ── Clear le challenge-code AVANT de stocker le token ────────
      //
      // ⚠️ **Ordre important** — si on stockait d'abord le token puis
      //    qu'on clear `password-reset-code`, un `router.back()`
      //    rapide pourrait exploiter une race. Clear d'abord, store
      //    ensuite = atomique côté session.
      clearChallengeSession('password-reset-code');

      // ── Stocke la session token (kind `'password-reset-token'`) ──
      storeChallengeSession({
        kind: 'password-reset-token',
        resetToken: data.resetToken,
        expiresAt: data.expiresAt,
      });

      // ── Redirect étape 3 ─────────────────────────────────────────
      //
      // ⚠️ **PAS de `router.refresh()`** — la page étape 3 est un
      //    NOUVEAU render, rien à invalider côté RSC.
      router.push('/password/new');
    },
    onError: (raw) => {
      const err = toApiError(raw);
      setError(err);
    },
  });

  // ══════════════════════════════════════════════════════════════════════════
  // HOOK — usePasswordResetResend (cooldown + renvoi de code)
  // ══════════════════════════════════════════════════════════════════════════
  const resend = usePasswordResetResend({
    onSuccess: (data) => {
      // ── Met à jour le cooldown en session ────────────────────────
      if (challenge) {
        const updated: PasswordResetCodeChallenge = {
          ...challenge,
          resendAvailableAt: data.resendAvailableAt,
        };
        setChallenge(updated);
        storeChallengeSession(updated);
      }
      // ── Clear l'erreur précédente (le renvoi a réussi) ───────────
      setError(null);
    },
    onError: (raw) => {
      const err = toApiError(raw);
      setError(err);
    },
  });

  // ══════════════════════════════════════════════════════════════════════════
  // HANDLERS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Soumission — reset erreur, envoie `{ email|phone, code }` au hook.
   *
   * ⚠️ **`setError(null)` avant mutate** — efface un éventuel message
   *    précédent (`challenge_invalid` après un 1er essai raté).
   */
  const handleSubmit = useCallback(
    ({ code }: { code: string }) => {
      if (!challenge) return;
      setError(null);
      if (challenge.contact.kind === 'email') {
        verify.mutate({ email: challenge.contact.value, code });
      } else {
        verify.mutate({ phoneE164: challenge.contact.value, code });
      }
    },
    [verify, challenge],
  );

  /**
   * Renvoyer — reset erreur, envoie `{ email|phone }` au hook resend.
   * Sur succès, `resendAvailableAt` est mis à jour en session et
   * repoussé de 60 s.
   */
  const handleResend = useCallback(() => {
    if (!challenge) return;
    setError(null);
    if (challenge.contact.kind === 'email') {
      resend.mutate({ email: challenge.contact.value });
    } else {
      resend.mutate({ phoneE164: challenge.contact.value });
    }
  }, [resend, challenge]);

  // ══════════════════════════════════════════════════════════════════════════
  // RENDU
  // ══════════════════════════════════════════════════════════════════════════

  // ── Loader (premier render OU pendant redirect) ───────────────────
  //
  // ⚠️ **`!challenge` après `isBooting=false`** — situation brève
  //    pendant que `router.replace` s'exécute. Afficher le loader
  //    évite un flash de form vide avant le démontage.
  if (isBooting || !challenge) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loading variant="spinner" size="lg" />
      </div>
    );
  }

  // ── Form ─────────────────────────────────────────────────────────
  return (
    <VerifyResetCodeForm
      contact={challenge.contact.value}
      contactIsEmail={challenge.contact.kind === 'email'}
      onSubmit={handleSubmit}
      onResend={handleResend}
      isPending={verify.isPending}
      isResending={resend.isPending}
      challengeExpiresAt={challenge.expiresAt}
      resendAvailableAt={challenge.resendAvailableAt}
      error={error}
      onDismiss={() => setError(null)}
      resendHref={resendHref}
    />
  );
}

VerifyResetCodeFlow.displayName = 'VerifyResetCodeFlow';
