/**
 * Rôle : **Formulaire de demande de reset — présentation pure**.
 * Transparent (aucun fond, aucune bordure, aucun padding externe) —
 * le layout `(auth)/layout.tsx` rend la card et le hero.
 *
 * **Contexte** — l'utilisateur a oublié son mot de passe. Il saisit
 * l'email OU le téléphone associé à son compte. Le backend envoie un
 * code OTP SI le compte existe (anti-énumération stricte). Le form
 * ne sait JAMAIS si le compte existe — c'est volontaire.
 *
 * **Layout — 4 blocs verticaux** (`gap-8`) :
 *
 *   1. **Header LEFT-ALIGNED** — eyebrow uppercase + titre `text-3xl`
 *      + description (« Saisissez l'e-mail ou le numéro associé »).
 *   2. **Switch canal** (Email ⇄ Téléphone) — pill `rounded-full`
 *      `bg-muted` avec indicateur coulissant framer-motion.
 *   3. **Champ email OU téléphone** — transition `opacity + translateY`.
 *   4. **Actions** — CTA `Envoyer le code` `h-12 rounded-md` + lien
 *      « Retour à la connexion ».
 *
 * ⚠️ **Switch canal — `role="tablist"`** — sémantique d'un choix A/B
 *    (pas `switch` on/off). Chaque bouton est `role="tab"` +
 *    `aria-selected`. Cohérent avec `login-form.tsx` (même pattern
 *    framer-motion `layoutId` + AnimatePresence pour le contenu).
 *
 * ⚠️ **CTA `rounded-md`** — la décision design actuelle est
 *    `rounded-md` pour les inputs et CTA (plus de `rounded-full`).
 *    Le pill du switch reste `rounded-full` (pattern tablist
 *    universel).
 *
 * ⚠️ **Pré-remplissage initial uniquement** — `initialEmail` et
 *    `initialPhoneE164` sont fournis par le flow depuis l'URL. Ils
 *    servent uniquement à initialiser le state : une mise à jour des
 *    props ne remplace jamais la saisie en cours.
 *
 * ⚠️ **Priorité canal** — un email initial non vide sélectionne
 *    l'onglet e-mail, sinon un téléphone sélectionne l'onglet téléphone.
 *    Si les deux existent, l'email est prioritaire.
 *
 * ⚠️ **`organization` — absent** — le reset password n'est PAS
 *    org-scoped (contrairement à login/register). Le reset de mot
 *    de passe est global à l'utilisateur (un seul mot de passe quel
 *    que soit l'org active).
 *
 * Dépend de :
 *   - `framer-motion` (`motion`, `AnimatePresence`)
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/components/form/{email,phone}-input`
 *   - `@/components/form/{form-field,form-actions,form-error}`
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@hugeicons/core-free-icons` (`Mail01Icon`, `SmartPhone01Icon`,
 *     `SentIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/contracts` (`PasswordResetRequest`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/auth/flows/forgot-password-flow.tsx`
 *   - `app/[locale]/(auth)/password/forgot/page.tsx` (via flow)
 */

'use client';

import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Mail01Icon, SentIcon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { PasswordResetRequest } from '@workspace/contracts';

import { StepIndicator } from '@/components/common/step-indicator';
import { EmailInput } from '@/components/form/email-input';
import { FormActions } from '@/components/form/form-actions';
import { FormError, type FormErrorValue } from '@/components/form/form-error';
import { FormField } from '@/components/form/form-field';
import { PhoneInput } from '@/components/form/phone-input';
import { Link } from '@/i18n/navigation';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Canal de contact choisi par l'utilisateur.
 *
 *   - `'email'` — saisie d'un email (`PasswordResetRequest.email` rempli) ;
 *   - `'phone'` — saisie d'un téléphone E.164
 *     (`PasswordResetRequest.phoneE164` rempli).
 */
export type ForgotPasswordChannel = 'email' | 'phone';

/**
 * Props du `<ForgotPasswordForm>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut**.
 */
export interface ForgotPasswordFormProps {
  /**
   * Callback de soumission — reçoit le body `PasswordResetRequest`
   * (XOR `{ email }` OU `{ phoneE164 }`, jamais les deux).
   *
   * ⚠️ **Type `PasswordResetRequest` du contracts** — le flow
   *    transmet directement au hook `usePasswordResetRequest()` qui
   *    accepte le même type. Zéro transformation côté flow.
   */
  onSubmit: (values: PasswordResetRequest) => void;

  /**
   * `true` pendant la mutation (`usePasswordResetRequest.isPending`)
   * — désactive input, switch et CTA. Le bouton CTA affiche un
   * spinner.
   */
  isPending?: boolean;

  /**
   * Message d'erreur backend (clé i18n `auth.errors.*` OU message
   * brut). `null` = pas d'erreur, la bannière est masquée.
   */
  error?: FormErrorValue;

  /** Callback qui efface l'erreur affichée. */
  onDismiss?: () => void;

  /**
   * Email pré-rempli (depuis `?email=` de l'URL). Prioritaire sur
   * `initialPhoneE164` si les deux sont fournis.
   *
   * ⚠️ Utilisé uniquement comme valeur initiale : après le mount, le
   *    state local prend le relais et cette prop ne réécrase pas la saisie.
   *
   * ⚠️ Force `channel='email'` si la valeur est non vide.
   */
  initialEmail?: string;

  /**
   * Téléphone E.164 pré-rempli (depuis `?phone=` de l'URL). Utilisé
   * uniquement si `initialEmail` est absent ou vide.
   *
   * ⚠️ Force `channel='phone'` si la valeur est non vide.
   */
  initialPhoneE164?: string;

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
 * Options du switch canal — ordre stable `[email, phone]`.
 *
 * ⚠️ **Ordre fixe** — la mémoire musculaire de l'utilisateur
 *    s'attend à voir « E-mail | Téléphone ». Un tri dynamique
 *    casserait l'UX et rendrait les tests E2E flaky.
 */
const CHANNEL_OPTIONS: Array<{
  value: ForgotPasswordChannel;
  icon: typeof Mail01Icon;
}> = [
  { value: 'email', icon: Mail01Icon },
  { value: 'phone', icon: SmartPhone01Icon },
];

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formulaire de demande de reset — switch canal + champ unique.
 *
 * @example Utilisation basique
 *   ```tsx
 *   <ForgotPasswordForm
 *     onSubmit={(values) => request.mutate(values)}
 *     isPending={request.isPending}
 *     error={error}
 *   />
 *   ```
 */
export function ForgotPasswordForm({
  onSubmit,
  isPending = false,
  error,
  onDismiss,
  initialEmail,
  initialPhoneE164,
  className,
}: ForgotPasswordFormProps) {
  const t = useTranslations('auth.forgotPassword');

  const initialChannel: ForgotPasswordChannel = initialEmail
    ? 'email'
    : initialPhoneE164
      ? 'phone'
      : 'email';

  const [channel, setChannel] = useState<ForgotPasswordChannel>(initialChannel);
  const [email, setEmail] = useState(initialEmail ?? '');
  const [phone, setPhone] = useState(initialPhoneE164 ?? '');

  const canSubmit =
    ((channel === 'email' && email.length > 0) || (channel === 'phone' && phone.length > 0)) &&
    !isPending;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit(channel === 'email' ? { email: email.trim() } : { phoneE164: phone });
  };

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-8', className)} noValidate>
      <StepIndicator
        steps={[
          { id: 'request', label: t('steps.request') },
          { id: 'verify', label: t('steps.verify') },
          { id: 'newPassword', label: t('steps.newPassword') },
        ]}
        currentStep="request"
        orientation="horizontal"
        size="sm"
      />

      {/* Header — LEFT-ALIGNED */}
      <header className="space-y-3 text-left">
        <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
          {t('eyebrow')}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground max-w-sm text-sm">{t('description')}</p>
      </header>

      {/* Bannière erreur */}
      <AnimatePresence initial={false}>
        {error && <FormError error={error} onDismiss={onDismiss} />}
      </AnimatePresence>

      {/* Switch canal */}
      <ChannelSwitch value={channel} onChange={setChannel} disabled={isPending} />

      {/* Champ email OU phone */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={channel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
        >
          {channel === 'email' ? (
            <FormField id="forgot-email" label={t('email.label')} required>
              <EmailInput
                id="forgot-email"
                value={email}
                onChange={setEmail}
                placeholder={t('email.placeholder')}
                autoComplete="email"
                disabled={isPending}
                required
              />
            </FormField>
          ) : (
            <FormField id="forgot-phone" label={t('phone.label')} required>
              <PhoneInput
                id="forgot-phone"
                value={phone}
                onChange={setPhone}
                placeholder={t('phone.placeholder')}
                disabled={isPending}
                required
              />
            </FormField>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Actions — CTA rounded-md + lien retour */}
      <FormActions
        submitLabel={t('submit')}
        pendingLabel={t('submitting')}
        isPending={isPending}
        disabled={!canSubmit}
        fullWidth
        submitIcon={SentIcon}
        submitClassName="h-12 rounded-md text-base font-medium shadow-sm transition-shadow hover:shadow-md"
      >
        <p className="text-muted-foreground text-center text-sm">
          {t('backToLoginPrompt')}{' '}
          <Link
            href="/login"
            className="text-primary font-medium underline-offset-4 transition-colors hover:underline"
          >
            {t('backToLogin')}
          </Link>
        </p>
      </FormActions>

      {/* Footnote sécurité */}
      <p className="text-muted-foreground/70 text-center text-xs">{t('securityNotice')}</p>
    </form>
  );
}

ForgotPasswordForm.displayName = 'ForgotPasswordForm';

// ════════════════════════════════════════════════════════════════════════════
// ChannelSwitch — pill rounded-full animé (framer-motion)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props internes de `<ChannelSwitch>`.
 */
interface ChannelSwitchProps {
  /** Canal actuellement sélectionné. */
  value: ForgotPasswordChannel;
  /** Callback de changement — reçoit le nouveau canal. */
  onChange: (next: ForgotPasswordChannel) => void;
  /** `true` = switch désactivé (mutation en cours). */
  disabled?: boolean;
}

/**
 * Switch à 2 positions (Email ⇄ Téléphone) — indicateur coulissant.
 *
 * ⚠️ **`role="tablist"` + `role="tab"` + `aria-selected`** — sémantique
 *    d'un choix A/B (pas `switch` on/off).
 *
 * ⚠️ **Pill `rounded-full` conservée** — contrairement aux inputs
 *    et au CTA qui sont `rounded-md`, le pill du switch reste
 *    `rounded-full` (pattern tablist universel).
 *
 * ⚠️ **`layoutId` framer-motion** — spring rapide (`stiffness: 400,
 *    damping: 30`). L'indicateur coulisse entre les 2 positions.
 */
function ChannelSwitch({ value, onChange, disabled }: ChannelSwitchProps) {
  const t = useTranslations('auth.forgotPassword');

  return (
    <div
      role="tablist"
      aria-label={t('channels.label')}
      className="bg-muted relative flex w-full rounded-md p-1"
    >
      {CHANNEL_OPTIONS.map((opt) => {
        const isActive = value === opt.value;
        const Icon = opt.icon;

        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.value)}
            disabled={disabled}
            className="relative z-10 flex flex-1 items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed"
          >
            {isActive && (
              <motion.span
                layoutId="forgot-password-channel-indicator"
                className="bg-background dark:bg-primary absolute inset-0 rounded-md shadow-sm"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                aria-hidden="true"
              />
            )}
            <HugeiconsIcon
              icon={Icon}
              className={cn(
                'relative z-10 size-4 transition-colors',
                isActive ? 'text-foreground' : 'text-muted-foreground',
              )}
              aria-hidden="true"
            />
            <span
              className={cn(
                'relative z-10 transition-colors',
                isActive ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {t(`channels.${opt.value}`)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
