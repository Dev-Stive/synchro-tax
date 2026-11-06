/**
 * Rôle : **Formulaire MFA challenge — présentation pure**. Transparent
 * (aucun fond, aucune bordure, aucun padding externe) — le layout
 * `(auth)/layout.tsx` rend la card et le hero.
 *
 * **Contexte** — l'utilisateur s'est connecté avec un mot de passe
 * correct (`POST /v1/auth/login`), mais son compte a la MFA activée
 * (TOTP authenticator). Le backend a retourné `401 auth.mfa_required`
 * + un `challengeToken`. Le hook `use-login` a automatiquement
 * redirigé vers `/mfa?token=<challengeToken>`. L'utilisateur doit
 * saisir son code TOTP à 6 chiffres pour créer la session.
 *
 * **Layout — 4 blocs verticaux** (`gap-8`) :
 *
 *   1. **Header LEFT-ALIGNED** (brandé si `organization`) — eyebrow
 *      uppercase + titre `text-3xl` + description (« Entrez le code
 *      affiché dans votre application d'authentification »).
 *   2. **Bannière erreur** (animée via `<AnimatePresence>`).
 *   3. **Input OTP** — 6 slots `h-12 w-12 rounded-md`, précédés
 *      d'une rangée `timer + renvoyer` (optionnel — voir ci-dessous).
 *   4. **Actions** — CTA `Vérifier` `h-12 rounded-md` + lien
 *      « Retour à la connexion ».
 *
 * **Countdown + Renvoyer — V1.1** :
 *
 *   - **Timer (gauche)** — compte à rebours `MM:SS` de
 *     `challengeExpiresAt`. Gris normal, `text-destructive` quand
 *     expiré, `text-amber-600` quand < 30s. Le composant est
 *     `aria-live="polite"` (annonce les changements aux lecteurs
 *     d'écran sans être intrusif).
 *   - **Bouton Renvoyer (droite)** — visible SEULEMENT si la prop
 *     `onResend` est fournie. Cooldown 60s piloté par
 *     `resendAvailableAt` (`useCountdown`). Spinner pendant
 *     `isResending`.
 *   - **MFA — `onResend` NON fourni** — le code TOTP est généré par
 *     l'application authenticator côté client. Le backend ne peut PAS
 *     « renvoyer » un nouveau code (il n'en produit pas). En V1, le
 *     flow MFA NE PASSE PAS `onResend` → pas de bouton affiché. La
 *     seule voie de récupération si le challenge expire est
 *     « Refaire la connexion » (lien permanent en bas).
 *
 * ⚠️ **État "expiré" — UI dédiée** — quand `challengeExpiresAt` est
 *    dépassé :
 *      - l'input OTP est `disabled` ;
 *      - le timer affiche `t('countdown.expired')` en `text-destructive` ;
 *      - le CTA `Vérifier` est remplacé par un **bouton pleine largeur
 *        "Refaire la connexion"** (link vers `/login` ou
 *        `/login/<slug>`). Un form disabled sans CTA alternatif
 *        serait une impasse UX.
 *
 * ⚠️ **Design — `rounded-md` uniformisé** — OTP slots, CTA, bouton
 *    Renvoyer : tous `rounded-md` (8px). Plus de `rounded-full` ni
 *    `rounded-xl`. Cohérent avec les autres forms `(auth)`.
 *
 * ⚠️ **`canSubmit` strict** — bouton disabled tant que :
 *      - `code.length !== 6` (code complet) ;
 *      - `isPending === true` (mutation en cours) ;
 *      - `isExpired === true` (challenge trop vieux — le backend
 *        rejetterait `auth.mfa_challenge_expired` de toute façon).
 *
 * ⚠️ **Auto-submit à 6 chiffres — NON implémenté** — un auto-submit
 *    prématuré (mauvaise frappe) créerait un flash d'erreur avant
 *    que l'utilisateur ne puisse corriger. Validation manuelle plus
 *    fiable pour un code à 6 chiffres.
 *
 * ⚠️ **`formatTime` — helper externe** — importé de
 *    `@/lib/format/date`. Doit être défini ainsi :
 *    `(s: number) => \`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}\``.
 *    Si le helper n'existe pas, inliner la fonction en bas de ce
 *    fichier (c'est 3 lignes).
 *
 * Dépend de :
 *   - `framer-motion` (`AnimatePresence` — transition erreur)
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/components/form/{form-actions,form-error}`
 *   - `@/hooks/use-countdown` (`useCountdown` — timer 1Hz)
 *   - `@/lib/format/date` (`formatTime` — MM:SS)
 *   - `@workspace/ui/components/{button,input-otp}`
 *   - `@hugeicons/core-free-icons` (`CheckmarkCircle02Icon`,
 *     `Timer02Icon`, `RefreshIcon`, `Loading03Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/auth/flows/mfa-challenge-flow.tsx`
 *   - `app/[locale]/(auth)/mfa/page.tsx` (via flow)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, mfa_factors, user_sessions)
 *   - `0019_channels_security` (mfa_factors, rate limiting Redis)
 */

'use client';

import { useState, type FormEvent } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  CheckmarkCircle02Icon,
  Loading03Icon,
  RefreshIcon,
  Timer02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { PublicOrganizationLookup } from '@workspace/contracts';

import { FormActions } from '@/components/form/form-actions';
import { FormError, type FormErrorValue } from '@/components/form/form-error';
import { useCountdown } from '@/hooks/use-countdown';
import { Link } from '@/i18n/navigation';
import { formatTimeSeconds } from '@/lib/format/date';
import { Button } from '@workspace/ui/components/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@workspace/ui/components/input-otp';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Valeurs remontées par `onSubmit` au flow.
 *
 * ⚠️ **PAS de `channel`** — la MFA est mono-canal (TOTP uniquement).
 *    Le flow mappe `code` → `totpCode` (contrat backend) au moment
 *    du `mutate()`.
 */
export interface MfaChallengeFormValues {
  /**
   * Code TOTP à 6 chiffres — généré par l'application authenticator
   * de l'utilisateur (Google Authenticator, 1Password, Authy…).
   */
  code: string;
}

/**
 * Props du `<MfaChallengeForm>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — le composant est
 *    monté par le flow MFA qui a la responsabilité des données de
 *    session. Chaque prop doit être auto-documentée.
 */
export interface MfaChallengeFormProps {
  /**
   * Organisation cible — `PublicOrganizationLookup` chargée par la
   * page Server Component si `?org=` présent.
   *
   * Effets :
   *   - logo + displayName dans le header brandé ;
   *   - lien retour pointe vers `/login/<slug>` (au lieu de `/login`).
   */
  organization?: PublicOrganizationLookup;

  /**
   * Callback de soumission — reçoit `{ code }`. Le flow mappe vers
   * `{ challengeToken, totpCode }` et appelle `mfa.mutate`.
   */
  onSubmit: (values: MfaChallengeFormValues) => void;

  /**
   * `true` pendant la mutation `useMfaChallenge.mutate` — désactive
   * l'OTP, le bouton Renvoyer, et le CTA. Le CTA affiche un spinner.
   */
  isPending?: boolean;

  /**
   * ISO 8601 — date d'expiration du challenge.
   *
   * Effets :
   *   - `undefined` → pas de timer affiché, pas de disabled sur
   *     expiration ;
   *   - fournie + dépassée → OTP disabled, timer en `text-destructive`,
   *     CTA remplacé par « Refaire la connexion ».
   */
  challengeExpiresAt?: string;

  /**
   * Message d'erreur backend (déjà résolu par `onInvalidCode` du
   * hook — c'est un message clair, pas un code d'erreur).
   * `null` / `undefined` → pas d'erreur, la bannière est masquée.
   */
  error?: FormErrorValue;

  /** Callback qui efface l'erreur affichée. */
  onDismiss?: () => void;

  /**
   * Classe CSS additionnelle sur le `<form>` — utile pour ajuster
   * le spacing ou override le `gap-8` par défaut.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Nombre de chiffres du code TOTP — 6 (standard RFC 6238).
 */
const OTP_LENGTH = 6;

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formulaire MFA challenge — OTP 6 chiffres + countdown + (optionnel)
 * bouton Renvoyer.
 *
 * @example Standard (MFA — sans resend, avec countdown)
 *   ```tsx
 *   <MfaChallengeForm
 *     challengeExpiresAt="2026-11-04T15:50:00Z"
 *     onSubmit={({ code }) => mfa.mutate({ challengeToken: token, totpCode: code })}
 *     isPending={mfa.isPending}
 *     error={error}
 *   />
 *   ```
 *
 * @example Org-scoped (branding + lien retour login/<slug>)
 *   ```tsx
 *   <MfaChallengeForm
 *     organization={orgLookup}
 *     challengeExpiresAt={expiresAt}
 *     onSubmit={handleSubmit}
 *     isPending={mfa.isPending}
 *     error={error}
 *   />
 *   ```
 *
 * @example Avec resend (cas non-MFA, ex. reuse pour d'autres flows)
 *   ```tsx
 *   <MfaChallengeForm
 *     challengeExpiresAt={expiresAt}
 *     resendAvailableAt={resendAvailableAt}
 *     onSubmit={handleSubmit}
 *     onResend={() => resend.mutate({})}
 *     isPending={mfa.isPending}
 *     isResending={resend.isPending}
 *     error={error}
 *   />
 *   ```
 */
export function MfaChallengeForm({
  organization,
  onSubmit,
  isPending = false,
  challengeExpiresAt,
  error,
  onDismiss,
  className,
}: MfaChallengeFormProps) {
  const t = useTranslations('auth.mfa');

  const [code, setCode] = useState('');

  // ── Timer d'expiration du challenge (1 tick/s) ────────────────────
  //
  // ⚠️ **`useCountdown` s'arrête à 0** — pas de re-render après
  //    expiration. Le hook est SSR-safe (calcul initial déterministe).
  const remainingSeconds = useCountdown({ targetIso: challengeExpiresAt });
  const isExpired = Boolean(challengeExpiresAt) && remainingSeconds === 0;
  const isUrgent = !isExpired && remainingSeconds > 0 && remainingSeconds <= 30;

  // ── canSubmit strict ──────────────────────────────────────────────
  const canSubmit = code.length === OTP_LENGTH && !isPending && !isExpired;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({ code });
  };

  const loginHref = organization ? (`/login/${organization.slug}` as const) : ('/login' as const);

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-8', className)} noValidate>
      {/* ════════════════════════════════════════════════════════════════
       *  HEADER — LEFT-ALIGNED (brandé ou générique)
       * ════════════════════════════════════════════════════════════════ */}
      <header className="space-y-3 text-left">
        {organization?.logoUrl && (
          <img
            src={organization.logoUrl}
            alt={organization.displayName}
            className="ring-border size-14 rounded-full object-cover ring-2"
            loading="eager"
          />
        )}
        <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
          {t('eyebrow')}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground max-w-sm text-sm">{t('description')}</p>
      </header>

      {/* ════════════════════════════════════════════════════════════════
       *  BANNIÈRE ERREUR — animée (fade in/out + collapse)
       * ════════════════════════════════════════════════════════════════ */}
      <AnimatePresence initial={false}>
        {error && <FormError error={error} onDismiss={onDismiss} />}
      </AnimatePresence>

      {/* ════════════════════════════════════════════════════════════════
       *  INPUT OTP + COUNTDOWN + RESEND
       * ════════════════════════════════════════════════════════════════ */}
      <div className="space-y-3">
        {/* ── Row : timer (gauche) + resend (droite, si fourni) ────── */}
        <div className="flex items-center justify-between gap-3">
          {challengeExpiresAt ? (
            <div
              className={cn(
                'text-muted-foreground inline-flex items-center gap-1.5 text-xs font-medium',
                isExpired && 'text-destructive',
                isUrgent && 'text-amber-600 dark:text-amber-400',
              )}
              aria-live="polite"
            >
              <HugeiconsIcon icon={Timer02Icon} className="size-3.5 shrink-0" aria-hidden="true" />
              {isExpired ? (
                <span>{t('countdown.expired')}</span>
              ) : (
                <span>
                  {t('countdown.remaining', {
                    time: formatTimeSeconds(remainingSeconds),
                  })}
                </span>
              )}
            </div>
          ) : (
            <span aria-hidden="true" />
          )}
        </div>

        {/* ── Label ─────────────────────────────────────────────────── */}
        <label htmlFor="mfa-code" className="block text-sm font-medium">
          {t('codeLabel')}
        </label>

        {/* ── Input OTP — 6 slots `rounded-md`, disabled si expiré ──── */}
        <InputOTP
          id="mfa-code"
          maxLength={OTP_LENGTH}
          value={code}
          onChange={setCode}
          disabled={isPending || isExpired}
          aria-label={t('codeLabel')}
        >
          <InputOTPGroup className="relative flex w-full gap-2 rounded-md p-1">
            {Array.from({ length: OTP_LENGTH }, (_, i) => (
              <InputOTPSlot
                key={i}
                index={i}
                className="border-border bg-background focus:border-ring focus:ring-ring/20 size-14 rounded-md border text-lg font-semibold transition-shadow focus:ring-2"
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>

      {/* ════════════════════════════════════════════════════════════════
       *  ACTIONS — 2 cas :
       *
       *    - **expiré**  → bouton pleine largeur "Refaire la connexion"
       *      (le form est disabled, un CTA submit serait une impasse) ;
       *    - **normal**  → CTA Vérifier + lien "Retour à la connexion".
       * ════════════════════════════════════════════════════════════════ */}
      {isExpired ? (
        <Button className="h-12 w-full rounded-md text-base font-medium shadow-sm transition-shadow hover:shadow-md">
          <Link href={loginHref}>{t('backToLogin')}</Link>
        </Button>
      ) : (
        <FormActions
          submitLabel={t('submit')}
          pendingLabel={t('submitting')}
          isPending={isPending}
          disabled={!canSubmit}
          fullWidth
          submitIcon={CheckmarkCircle02Icon}
          submitClassName="h-12 rounded-md text-base font-medium shadow-sm transition-shadow hover:shadow-md"
        >
          <p className="text-muted-foreground text-center text-sm">
            {t('lostAccess')}{' '}
            <Link
              href={loginHref}
              className="text-primary font-medium underline-offset-4 transition-colors hover:underline"
            >
              {t('backToLogin')}
            </Link>
          </p>
        </FormActions>
      )}

      {/* ════════════════════════════════════════════════════════════════
       *  FOOTNOTE SÉCURITÉ — rappel utilisateur
       * ════════════════════════════════════════════════════════════════ */}
      <p className="text-muted-foreground/70 text-center text-xs">{t('securityNotice')}</p>
    </form>
  );
}

MfaChallengeForm.displayName = 'MfaChallengeForm';
