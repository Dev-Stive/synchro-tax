/**
 * Rôle : **Flow de vérification de contact** — orchestre
 * `<VerifyForm>` avec `useVerifyContact` +
 * `useVerifyContactResend`. **V1.1** :
 *
 *   - **Session guard** — lit `verify-contact` depuis
 *     `sessionStorage` (créée par `register-flow.tsx`). Si absente
 *     MAIS URL a email/phone → fallback compat (backend rejettera
 *     si invalide). Sinon → `<EmptyState title="Lien invalide">`.
 *   - **Countdown + Renvoyer** — passe `challengeExpiresAt` /
 *     `resendAvailableAt` au form, gère `useVerifyContactResend`.
 *   - **Resend met à jour le cooldown + l'expiration** en session
 *     (le backend crée un NOUVEAU challenge à chaque resend).
 *
 * **Session guard — V1.1** :
 *
 *   1. **Priorité session** — `readChallengeSession('verify-contact')`
 *      retourne `{ contacts, expiresAt, resendAvailableAt }` si
 *      présent ET non expiré. Utilise ces valeurs.
 *   2. **Fallback URL** — si session absente MAIS `?email=` ou
 *      `?phone=` présent, construit une session éphémère (TTL 10 min,
 *      cooldown 60 s) sans `challengeSession`. Compat anciens flows
 *      register.
 *   3. **Ni session ni URL** → `<EmptyState>` avec lien de retour
 *      vers `/register` (PAS de redirect — le user peut vouloir
 *      revenir en arrière).
 *
 * ⚠️ **Pas de redirect sur "no contact"** — contrairement à
 *    `verify-reset-code-flow` (qui redirect `/password/forgot`), le
 *    `verify-contact` est une étape terminale du flow register. Si
 *    l'URL est cassée (ni session ni contact), on affiche un
 *    `<EmptyState>` avec un CTA clair « Retour à l'inscription ».
 *
 * ⚠️ **Fallback URL — pourquoi le garder** — les anciens flows
 *    register ne stockent pas encore la session. On ne peut PAS
 *    casser ces utilisateurs. Le contrat backend retournera
 *    `challengeSession` dans la réponse register (à ajouter côté
 *    `register-flow.tsx`).
 *
 * ⚠️ **Clear session sur succès** — `useVerifyContact.onSuccess`
 *    clear la session `verify-contact` AVANT la redirection (le
 *    hook appelle `options.onSuccess` PUIS navigue vers
 *    `/login?email=...&org=...`). Résultat : après vérification
 *    réussie, un `router.back()` ne peut pas rejouer `/verify`
 *    (session absente → EmptyState).
 *
 * ⚠️ **Resend — met à jour expiresAt AUSSI** — chaque appel
 *    `resend` crée un NOUVEAU `verification_challenge` côté backend.
 *    Le nouveau challenge a une nouvelle `expiresAt` (TTL 10 min
 *    frais) + un nouveau `resendAvailableAt` (cooldown 60 s). On met
 *    à jour les 2 dans la session storage. Si le backend n'inclut
 *    pas `expiresAt` dans la réponse, on recalcule localement
 *    (10 min from now).
 *
 * ⚠️ **`isBooting` — SSR-safe** — au premier render, `sessionStorage`
 *    n'est pas encore lu (SSR). On affiche un loader tant que
 *    `readChallengeSession` n'a pas tourné côté client. Évite un
 *    flash d'EmptyState suivi du form.
 *
 * ⚠️ **Pas de source d'URL pré-dominante** — priorité STRICTE :
 *    session > URL > EmptyState. Une session valide remplace
 *    TOUJOURS le fallback URL (source de vérité la plus récente).
 *
 * Dépend de :
 *   - `next/navigation` (`useRouter`)
 *   - `react` (`useCallback`, `useEffect`, `useState`)
 *   - `@/components/auth/verify-form`
 *   - `@/components/common/empty-state`
 *   - `@/features/auth/hooks/auth/use-verify`
 *     (`useVerifyContact`, `useVerifyContactResend`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/lib/auth/challenge-session`
 *     (`readChallengeSession`, `storeChallengeSession`,
 *     `clearChallengeSession`, `VerifyContactChallenge`)
 *   - `@/lib/api/errors` (`getErrorMessage`, `toApiError`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/verify/page.tsx`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges)
 *   - `0024_organization_marketplace` (org context via `orgSlug`)
 */

'use client';

import { useCallback, useEffect, useState } from 'react';

import type { PublicOrganizationLookup } from '@workspace/contracts';

import type { FormErrorValue } from '@/components/form/form-error';
import { VerifyForm, type VerifyFormValues } from '@/components/auth/verify-form';
import { EmptyState } from '@/components/common/empty-state';
import { useVerifyContact, useVerifyContactResend } from '@/features/auth/hooks/auth/use-verify';
import { Link } from '@/i18n/navigation';
import {
  clearChallengeSession,
  readChallengeSession,
  storeChallengeSession,
  type VerifyContactChallenge,
} from '@/lib/auth/challenge';
import { toApiError } from '@/lib/api/errors';

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ════════════════════════════════════════════════════════════════════════════

/**
 * TTL par défaut du challenge quand on est en fallback URL (legacy)
 * — aligné sur le backend (10 min).
 */
const LEGACY_CHALLENGE_TTL_MS = 10 * 60_000;

/**
 * Cooldown par défaut du bouton Renvoyer en fallback URL (60 s).
 */
const LEGACY_RESEND_COOLDOWN_MS = 60_000;

/**
 * Vérifie qu'une string est un ISO 8601 valide.
 *
 * @internal
 */
function isValidIso(value: string | undefined): value is string {
  if (!value) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<VerifyFlow>`.
 *
 * ⚠️ **`email` et `phoneE164` — fallback URL uniquement** — la
 *    session storage est la source de vérité en V1.1. Les props URL
 *    ne sont utilisées QUE si `readChallengeSession` retourne `null`
 *    (compat anciens flows).
 */
export interface VerifyFlowProps {
  /** Email du compte (fallback URL — `?email=`). */
  email?: string;
  /** Téléphone E.164 (fallback URL — `?phone=`). */
  phoneE164?: string;
  /** Organisation cible (branding + liens retour register). */
  organization?: PublicOrganizationLookup;
  /**
   * `true` si l'utilisateur arrive depuis `/login` (cas
   * `pending_verification`). Transmis au form pour adapter le
   * header (« Activez votre compte » au lieu de « Vérifiez votre
   * compte »).
   *
   * ⚠️ **N'affecte PAS le flow** — seule la présentation change.
   *    Le submit, le resend et les erreurs restent identiques.
   */
  fromLogin?: boolean;

  /**
   * ISO 8601 — cooldown initial du bouton « Renvoyer ». Utilisé
   * UNIQUEMENT en fallback URL (pas de session storage).
   *
   * ⚠️ **Ignoré si une session `verify-contact` existe** — la
   *    session storage est la source de vérité (contient déjà son
   *    propre `resendAvailableAt`).
   *
   * ⚠️ **Format attendu** — ISO 8601 UTC (`2026-06-01T10:01:00.000Z`).
   *    Si invalide, on fallback sur `now + 60s` (défense).
   */
  initialResendAt?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Flow de vérification de contact complet.
 *
 * @example Cas nominal (session storage présente)
 *   ```tsx
 *   // register-flow a stocké { contacts, expiresAt, resendAvailableAt }
 *   <VerifyFlow organization={org} />
 *   ```
 *
 * @example Fallback URL (compat backward)
 *   ```tsx
 *   // /verify?email=amina@example.cm (ancien flow)
 *   <VerifyFlow email="amina@example.cm" />
 *   ```
 *
 * @example Aucun contact (lien cassé)
 *   ```tsx
 *   <VerifyFlow />
 *   // → affiche <EmptyState title="Lien invalide" />
 *   ```
 */
export function VerifyFlow({
  email,
  phoneE164,
  organization,
  fromLogin = false,
  initialResendAt,
}: VerifyFlowProps) {
  const [error, setError] = useState<FormErrorValue>(null);
  const [challenge, setChallenge] = useState<VerifyContactChallenge | null>(null);
  const [isBooting, setIsBooting] = useState(true);

  // ══════════════════════════════════════════════════════════════════════════
  // SESSION GUARD (mount)
  // ══════════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **Ordre de priorité** :
  //    1. Session storage (`readChallengeSession` valide TTL + kind).
  //    2. Fallback URL (construit une session éphémère en mémoire).
  //    3. Ni l'un ni l'autre → `challenge = null` → EmptyState.
  //
  // ⚠️ **Session valide remplace le fallback** — si session ET URL
  //    sont présentes, la session gagne (source la plus fiable).
  useEffect(() => {
    const session = readChallengeSession('verify-contact');
    if (session) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setChallenge(session);
      setIsBooting(false);
      return;
    }

    // ── Fallback URL — compat backward ET cas pending_verification ─
    //
    // ⚠️ **2 sources de fallback** :
    //    1. Register legacy (`?email=` / `?phone=`, pas de `resend_at`)
    //       → cooldown = now + 60s, expiresAt = now + 10 min.
    //    2. Login pending (`?email=&resend_at=&from=login`)
    //       → cooldown = resend_at (vient du backend), expiresAt
    //         approximé à resend_at + 9 min (= createdAt + 10 min).
    if (email || phoneE164) {
      // ── Cooldown — priorité `initialResendAt` (vient de /login) ─
      //
      // ⚠️ **Validation runtime** — `initialResendAt` peut être
      //    absent (register legacy) ou invalide (bug URL).
      //    `isValidIso` garantit un fallback propre.
      const resendAtIso: string = isValidIso(initialResendAt)
        ? initialResendAt
        : new Date(Date.now() + LEGACY_RESEND_COOLDOWN_MS).toISOString();

      // ── expiresAt — approximation depuis `resendAt` ─────────────
      //
      // ⚠️ **Formule** — le backend calcule
      //    `resendAvailableAt = challenge.createdAt + 60s`.
      //    Donc `challenge.createdAt = resendAvailableAt - 60s`.
      //    Et `expiresAt = createdAt + TTL(10min)`, soit
      //    `expiresAt = resendAvailableAt - 60s + 600s` =
      //    `resendAvailableAt + 540s` (= +9 min).
      //
      // ⚠️ **Approximation ACCEPTABLE** — si le backend change le
      //    TTL ou le cooldown, la formule casse, MAIS le backend
      //    reste la source de vérité (il rejette avec
      //    `auth.challenge_expired` si le code est expiré). Le
      //    timer est purement UX.
      const approxExpiresIso = new Date(new Date(resendAtIso).getTime() + 9 * 60_000).toISOString();

      const legacy: VerifyContactChallenge = {
        kind: 'verify-contact',
        challengeSession: '',
        contacts: { email, phoneE164 },
        expiresAt: approxExpiresIso,
        resendAvailableAt: resendAtIso,
      };
      setChallenge(legacy);
      setIsBooting(false);
      return;
    }

    // ── Ni session ni URL → EmptyState ────────────────────────────
    setIsBooting(false);
  }, [email, initialResendAt, phoneE164]);

  // ══════════════════════════════════════════════════════════════════════════
  // HOOK — useVerifyContact (mutation + redirect vers /login)
  // ══════════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **`onSuccess` — clear la session AVANT navigation** — le hook
  //    appelle `options.onSuccess` PUIS fait `router.push('/login?...')`.
  //    Après redirect, un `router.back()` ne peut pas rejouer le
  //    verify-contact (session absente → EmptyState).
  const verify = useVerifyContact({
    onSuccess: () => {
      clearChallengeSession('verify-contact');
    },
    onError: (raw) => {
      setError(toApiError(raw));
    },
  });

  // ══════════════════════════════════════════════════════════════════════════
  // HOOK — useVerifyContactResend (cooldown + renvoi de code)
  // ══════════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **`onSuccess` met à jour expiresAt + resendAvailableAt** — le
  //    backend crée un NOUVEAU challenge à chaque resend. On récupère
  //    la nouvelle expiration (ou on la recalcule à 10 min si absente
  //    de la réponse).
  const resend = useVerifyContactResend({
    onSuccess: (data) => {
      if (challenge) {
        // ── Nouvelle expiresAt — priorité backend, sinon 10min ────
        const nextExpiresAt =
          'expiresAt' in data && typeof data.expiresAt === 'string'
            ? data.expiresAt
            : new Date(Date.now() + LEGACY_CHALLENGE_TTL_MS).toISOString();

        const updated: VerifyContactChallenge = {
          ...challenge,
          expiresAt: nextExpiresAt,
          resendAvailableAt: data.resendAvailableAt,
        };
        setChallenge(updated);
        storeChallengeSession(updated);
      }
      // ── Clear l'erreur précédente (le renvoi a réussi) ────────────
      setError(null);
    },
    onError: (raw) => {
      setError(toApiError(raw));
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
   *
   * ⚠️ **`orgSlug` préservé** — pour la redirection finale vers
   *    `/login?org=<slug>` si le register était org-scoped. Le hook
   *    `useVerifyContact` l'injecte dans les query params du redirect
   *    post-succès.
   */
  const handleSubmit = useCallback(
    ({ channel, code }: VerifyFormValues) => {
      if (!challenge) return;
      setError(null);

      if (channel === 'email' && challenge.contacts.email) {
        verify.mutate({
          email: challenge.contacts.email,
          code,
          ...(organization ? { orgSlug: organization.slug } : {}),
        });
      } else if (channel === 'phone' && challenge.contacts.phoneE164) {
        verify.mutate({
          phoneE164: challenge.contacts.phoneE164,
          code,
          ...(organization ? { orgSlug: organization.slug } : {}),
        });
      }
    },
    [verify, challenge, organization],
  );

  /**
   * Renvoyer — reset erreur, envoie `{ email|phone }` au hook resend.
   *
   * ⚠️ **Priorité email puis phone** — si les deux contacts existent,
   *    on renvoie le code par EMAIL (canal par défaut). Le user peut
   *    toujours basculer via le switch et cliquer à nouveau sur
   *    Renvoyer (mais `resendAvailableAt` est partagé — un seul
   *    renvoi possible toutes les 60 s).
   */
  const handleResend = useCallback(() => {
    if (!challenge) return;
    setError(null);
    if (challenge.contacts.email) {
      resend.mutate({ email: challenge.contacts.email });
    } else if (challenge.contacts.phoneE164) {
      resend.mutate({ phoneE164: challenge.contacts.phoneE164 });
    }
  }, [resend, challenge]);

  // ══════════════════════════════════════════════════════════════════════════
  // RENDU
  // ══════════════════════════════════════════════════════════════════════════

  // ── Loader (premier render, session pas encore lue) ──────────────
  if (isBooting) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground text-sm">Chargement…</p>
      </div>
    );
  }

  // ── No contact → EmptyState ───────────────────────────────────────
  if (!challenge) {
    return (
      <EmptyState
        title="Lien invalide"
        description="Aucun contact à vérifier. Retournez à l'inscription pour recevoir un nouveau code."
        action={
          <Link
            href={organization ? `/register/${organization.slug}` : '/register'}
            className="text-primary font-medium underline-offset-4 hover:underline"
          >
            Retour à l'inscription
          </Link>
        }
      />
    );
  }

  // ── Form ─────────────────────────────────────────────────────────
  return (
    <VerifyForm
      email={challenge.contacts.email}
      phoneE164={challenge.contacts.phoneE164}
      organization={organization}
      onSubmit={handleSubmit}
      onResend={handleResend}
      isPending={verify.isPending}
      isResending={resend.isPending}
      challengeExpiresAt={challenge.expiresAt}
      resendAvailableAt={challenge.resendAvailableAt}
      error={error}
      onDismiss={() => setError(null)}
      fromLogin={fromLogin}
    />
  );
}

VerifyFlow.displayName = 'VerifyFlow';
