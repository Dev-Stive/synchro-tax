/**
 * Rôle : **Formulaire de vérification du code reset — présentation
 * pure** (étape 2 du flow password-reset). Transparent (aucun fond,
 * aucune bordure, aucun padding externe) — le layout
 * `(auth)/layout.tsx` rend la card et le hero.
 *
 * **Contexte** — l'utilisateur a demandé un reset (`/password/forgot`),
 * le backend a envoyé un code OTP **SI** le compte existe (anti-énum).
 * Il saisit maintenant le code à 6 chiffres. Sur succès :
 *   - le backend retourne `{ resetToken, expiresAt }` ;
 *   - le flow stocke le token en `sessionStorage` (kind
 *     `'password-reset-token'`) ;
 *   - redirect vers `/password/new` (étape 3).
 *
 * **Layout — 5 blocs verticaux** (`gap-8`) :
 *
 *   1. **Header LEFT-ALIGNED** — eyebrow uppercase + titre `text-3xl`
 *      + description (« Code envoyé à {contact} »).
 *   2. **Bannière erreur** (animée via `<AnimatePresence>`).
 *   3. **Row timer + resend** — countdown `MM:SS` à gauche (issu de
 *      `challengeExpiresAt`), bouton « Renvoyer » à droite (cooldown
 *      60s piloté par `resendAvailableAt`).
 *   4. **Input OTP** — 6 slots `h-12 w-12 rounded-md` (design
 *      `rounded-md` uniformisé), gap-2.
 *   5. **Actions** — CTA `Vérifier` `h-12 rounded-md` + lien
 *      « Retour à la connexion » OU bouton pleine largeur
 *      « Recommencer » si expiré.
 *
 * **Countdown + Renvoyer — V1.1** :
 *
 *   - **Timer (gauche)** — compte à rebours `MM:SS` de
 *     `challengeExpiresAt`. Gris normal, `text-destructive` quand
 *     expiré, `text-amber-600` quand < 30s. `aria-live="polite"`.
 *   - **Bouton Renvoyer (droite)** — visible SEULEMENT si la prop
 *     `onResend` est fournie. Cooldown 60s piloté par
 *     `resendAvailableAt` (`useCountdown`). Spinner pendant
 *     `isResending`. Le flow PASSE TOUJOURS `onResend` (endpoint
 *     `POST /v1/auth/password-reset/resend-code`).
 *   - **État "expiré" — UI dédiée** — quand `challengeExpiresAt` est
 *     dépassé : input `disabled`, timer en `text-destructive`, CTA
 *     `Vérifier` remplacé par un **bouton pleine largeur
 *     "Recommencer"** (link vers `resendHref` = étape 1
 *     pré-remplie). Un form disabled sans CTA alternatif serait une
 *     impasse UX.
 *
 * ⚠️ **Pas de switch canal** — contrairement à `verify-form.tsx`, le
 *    canal est déjà déterminé (le flow a été initié avec `email` OU
 *    `phoneE164`, pas les deux). Le contact est passé en prop pour
 *    l'affichage (« Code envoyé à {contact} »).
 *
 * ⚠️ **`canSubmit` strict** — bouton disabled tant que :
 *      - `code.length !== 6` (code complet) ;
 *      - `isPending === true` (mutation en cours) ;
 *      - `isExpired === true` (challenge trop vieux — le backend
 *        rejetterait `auth.challenge_invalid` de toute façon).
 *
 * ⚠️ **Design — `rounded-md` uniformisé** — OTP slots, CTA, bouton
 *    Renvoyer, bouton Recommencer : tous `rounded-md` (8px). Plus de
 *    `rounded-full` ni `rounded-xl`. Cohérent avec les autres forms
 *    `(auth)` (`verify-form`, `mfa-challenge-form`).
 *
 * ⚠️ **`formatTime` — helper externe** — importé de
 *    `@/lib/format/date`. Doit retourner `MM:SS` (padding 2 chiffres).
 *    Voir `mfa-challenge-form.tsx` pour l'implémentation de référence.
 *
 * ⚠️ **Pas de champ mot de passe** — la modification du mot de passe
 *    est l'affaire de l'étape 3 (`reset-password-form.tsx`). Séparer
 *    permet à l'utilisateur de découvrir une erreur de code AVANT de
 *    saisir un nouveau mot de passe (UX).
 *
 * ⚠️ **`resendHref` — fallback si expiré** — utilisé UNIQUEMENT quand
 *    le challenge est expiré (CTA "Recommencer"). Quand le challenge
 *    est actif, le bouton Renvoyer inline (à droite du timer)
 *    déclenche `onResend` — pas de navigation.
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
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/auth/flows/verify-reset-code-flow.tsx`
 *   - `app/[locale]/(auth)/password/reset/page.tsx` (via flow)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, verification_challenges)
 *   - `0019_channels_security` (password_reset purpose, TTL challenge)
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

import { StepIndicator } from '@/components/common/step-indicator';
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
 * ⚠️ **Pas de contact dans les valeurs** — le flow le connaît déjà
 *    (passé en prop). Le form ne remonte QUE le code saisi.
 */
export interface VerifyResetCodeFormValues {
  /**
   * Code OTP à 6 chiffres reçu par email/SMS à l'étape 1
   * (`/password/forgot`).
   */
  code: string;
}

/**
 * Props du `<VerifyResetCodeForm>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — le composant est
 *    monté par le flow étape 2 qui a la responsabilité des données de
 *    session (challenge code + contact). Chaque prop doit être
 *    auto-documentée.
 */
export interface VerifyResetCodeFormProps {
  /**
   * Contact cible pour l'affichage (« Code envoyé à {contact} »).
   * Peut être un email (`amina@example.cm`) ou un téléphone
   * (`+237655000000`).
   *
   * ⚠️ **Requis** — sans lui, le header affiche un message générique
   *    (« Saisissez le code reçu »). Le flow DOIT fournir un contact
   *    (il l'a depuis la session storage ou l'URL
   *    `/password/reset?email=X`).
   */
  contact?: string;

  /**
   * `true` si `contact` est un email (affichage « à {email} »),
   * `false` si c'est un téléphone (« au {phone} »). Défaut : `true`.
   */
  contactIsEmail?: boolean;

  /**
   * Callback de soumission — reçoit `{ code }`. Le flow ajoute
   * `email` OU `phoneE164` et transmet à
   * `usePasswordResetVerifyCode`.
   */
  onSubmit: (values: VerifyResetCodeFormValues) => void;

  /**
   * Callback "Renvoyer" — déclenche
   * `usePasswordResetResend.mutate()`. `undefined` → bouton non
   * rendu (mais le flow PASSE TOUJOURS ce callback — voir
   * `verify-reset-code-flow.tsx`).
   */
  onResend?: () => void;

  /**
   * `true` pendant la mutation de vérification
   * (`usePasswordResetVerifyCode.isPending`) — désactive OTP et CTA.
   * Le CTA affiche un spinner.
   */
  isPending?: boolean;

  /**
   * `true` pendant la mutation de renvoi
   * (`usePasswordResetResend.isPending`) — affiche un spinner inline
   * dans le bouton Renvoyer.
   */
  isResending?: boolean;

  /**
   * ISO 8601 — date d'expiration du challenge `password_reset`.
   *
   * Effets :
   *   - `undefined` → pas de timer affiché, pas de disabled sur
   *     expiration (fallback URL legacy) ;
   *   - fournie + dépassée → OTP disabled, timer en
   *     `text-destructive`, CTA remplacé par « Recommencer ».
   */
  challengeExpiresAt?: string;

  /**
   * ISO 8601 — timestamp avant lequel un renvoi est refusé
   * (cooldown 60s). `undefined` → bouton Renvoyer immédiatement
   * actif si `onResend` fourni.
   */
  resendAvailableAt?: string;

  /**
   * Message d'erreur backend (clé i18n `auth.errors.*` OU message
   * brut). `null` / `undefined` → pas d'erreur, la bannière est
   * masquée.
   */
  error?: FormErrorValue;

  /** Callback qui efface l'erreur affichée. */
  onDismiss?: () => void;

  /**
   * URL du lien « Recommencer » — affiché UNIQUEMENT quand le
   * challenge est expiré. Pointe vers `/password/forgot?email=X`
   * (étape 1 pré-remplie). Défaut : `/password/forgot` (sans query).
   *
   * ⚠️ **Ne PAS confondre avec le bouton Renvoyer inline** — ce
   *    dernier déclenche `onResend` (API call). `resendHref` est
   *    utilisé UNIQUEMENT en état expiré (navigation vers étape 1).
   */
  resendHref?: string;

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
 * Nombre de chiffres du code OTP — 6 (aligné
 * `PasswordResetVerifyCodeSchema.code` backend, `z.string().length(6)`).
 */
const OTP_LENGTH = 6;

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formulaire de vérification du code reset — OTP 6 chiffres +
 * countdown + Renvoyer + état expiré.
 *
 * @example Standard (challenge actif, resend disponible)
 *   ```tsx
 *   <VerifyResetCodeForm
 *     contact="amina@example.cm"
 *     contactIsEmail
 *     onSubmit={({ code }) => verify.mutate({ email, code })}
 *     onResend={() => resend.mutate({ email })}
 *     isPending={verify.isPending}
 *     isResending={resend.isPending}
 *     challengeExpiresAt={expiresAt}
 *     resendAvailableAt={resendAvailableAt}
 *     error={error}
 *   />
 *   ```
 *
 * @example Fallback URL (session legacy, pas de timer)
 *   ```tsx
 *   <VerifyResetCodeForm
 *     contact="+237655000000"
 *     contactIsEmail={false}
 *     onSubmit={handleSubmit}
 *     isPending={verify.isPending}
 *     error={error}
 *   />
 *   ```
 */
export function VerifyResetCodeForm({
  contact,
  contactIsEmail = true,
  onSubmit,
  onResend,
  isPending = false,
  isResending = false,
  challengeExpiresAt,
  resendAvailableAt,
  error,
  onDismiss,
  resendHref = '/password/forgot',
  className,
}: VerifyResetCodeFormProps) {
  const t = useTranslations('auth.verifyResetCode');

  const [code, setCode] = useState('');

  // ── Timer d'expiration du challenge (1 tick/s) ────────────────────
  //
  // ⚠️ **`useCountdown` s'arrête à 0** — pas de re-render après
  //    expiration. Le hook est SSR-safe (calcul initial déterministe).
  const remainingSeconds = useCountdown({ targetIso: challengeExpiresAt });
  const isExpired = Boolean(challengeExpiresAt) && remainingSeconds === 0;
  const isUrgent = !isExpired && remainingSeconds > 0 && remainingSeconds <= 30;

  // ── Cooldown du bouton Renvoyer (1 tick/s) ────────────────────────
  const resendCooldown = useCountdown({ targetIso: resendAvailableAt });
  const canResend = Boolean(onResend) && !isPending && !isResending && resendCooldown === 0;

  // ── canSubmit strict ──────────────────────────────────────────────
  const canSubmit = code.length === OTP_LENGTH && !isPending && !isExpired;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({ code });
  };

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-8', className)} noValidate>
      <StepIndicator
        steps={[
          { id: 'request', label: t('steps.request') },
          { id: 'verify', label: t('steps.verify') },
          { id: 'newPassword', label: t('steps.newPassword') },
        ]}
        currentStep="verify"
        orientation="horizontal"
        size="sm"
      />

      {/* ════════════════════════════════════════════════════════════════
       *  HEADER — LEFT-ALIGNED
       * ════════════════════════════════════════════════════════════════ */}
      <header className="space-y-3 text-left">
        <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
          {t('eyebrow')}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground max-w-sm text-sm">
          {contact
            ? contactIsEmail
              ? t('descriptionEmail', { email: contact })
              : t('descriptionPhone', { phone: contact })
            : t('description')}
        </p>
      </header>

      {/* ════════════════════════════════════════════════════════════════
       *  BANNIÈRE ERREUR — animée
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

          {onResend && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResend}
              disabled={!canResend}
              className="h-7 shrink-0 gap-1.5 px-2 text-xs font-medium"
            >
              {isResending ? (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  className="size-3.5 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <HugeiconsIcon icon={RefreshIcon} className="size-3.5" aria-hidden="true" />
              )}
              <span>
                {isResending
                  ? t('resend.sending')
                  : resendCooldown > 0
                    ? t('resend.cooldown', { seconds: resendCooldown })
                    : t('resend.button')}
              </span>
            </Button>
          )}
        </div>

        {/* ── Label ─────────────────────────────────────────────────── */}
        <label htmlFor="reset-code" className="block text-sm font-medium">
          {t('codeLabel')}
        </label>

        {/* ── Input OTP — 6 slots `rounded-md`, disabled si expiré ──── */}
        <InputOTP
          id="reset-code"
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
       *    - **expiré**  → bouton pleine largeur "Recommencer"
       *      (link vers `resendHref` = étape 1 pré-remplie) ;
       *    - **normal**  → CTA Vérifier + lien "Retour à la connexion".
       * ════════════════════════════════════════════════════════════════ */}
      {isExpired ? (
        <Button className="h-12 w-full rounded-md text-base font-medium shadow-sm transition-shadow hover:shadow-md">
          <Link href={resendHref}>{t('restartButton')}</Link>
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
            <Link
              href="/login"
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

VerifyResetCodeForm.displayName = 'VerifyResetCodeForm';
