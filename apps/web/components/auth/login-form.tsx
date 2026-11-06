/**
 * Rôle : **Formulaire de login — présentation pure**. Transparent
 * (aucun fond, aucune bordure, aucun padding externe) — le layout
 * `(auth)/layout.tsx` rend la card et le hero.
 *
 * **Layout — blocs verticaux** (`gap-8` entre eux) :
 *
 *   1. **Header LEFT-ALIGNED** (`text-left`, pas centré) — eyebrow
 *      uppercase + titre `text-3xl` + description. Affiche
 *      `signingInto + displayName` si `organization`, sinon
 *      `eyebrow + title + description` génériques.
 *   2. **Switch canal** (Email ⇄ Téléphone) animé `framer-motion`,
 *      suivi d'un hint localisé sur les identifiants utilisés à l'inscription.
 *   3. **Champs** — email OU téléphone (transition) + password.
 *   4. **Actions** — CTA `h-12` full-width avec icône
 *      flèche par défaut + slot children pour le lien « Créer un
 *      compte » (centré).
 *   5. **Footnote sécurité** — rappel muted.
 *
 * ⚠️ **Forgot-password à côté du label** — la prop `action` de
 *    `<FormField>` rend le lien sur la même ligne que le label
 *    password. PAS dans `FormActions`. Design « SaaS moderne ».
 *
 * ⚠️ **Header left-aligned** — `space-y-3 text-left` (pas
 *    `text-center`). Signature futuriste cohérente avec les cards
 *    d'entreprise (Figma, Linear, Stripe). Le logo de l'organisation
 *    (si fourni) apparaît en haut à gauche, cerclé `ring-2 ring-border`.
 *
 * ⚠️ **`FormActions fullWidth`** — le CTA est pleine largeur **à
 *    tous les breakpoints**. Le lien inscription est passé via
 *    `children` et apparaît en dessous du bouton (centré). Pas de
 *    `sm:ml-auto` qui pousserait le bouton à droite.
 *
 * ⚠️ **Icône du CTA — flèche par défaut** — `<FormActions>` affiche
 *    `ArrowRight01Icon` (flèche « continuer ») à gauche de
 *    « Se connecter ». Pendant `isPending`, l'icône est remplacée
 *    par un spinner `Loading03Icon`. Aucun `submitIcon` n'est passé
 *    — on utilise le défaut du composant.
 *
 * ⚠️ **`submitClassName`** — `h-12 rounded-md text-base font-medium
 *    shadow-sm hover:shadow-md transition-shadow` porté UNIQUEMENT
 *    par le bouton submit. Cohérent avec `h-12 rounded-md` des
 *    inputs.
 *
 * ⚠️ **PAS de MFA inline** — `useLogin` (côté flow) redirige vers
 *    `/mfa?token=` sur 401 `auth.mfa_required`. Le form n'affiche
 *    JAMAIS d'OTP.
 *
 * ⚠️ **Erreurs traduites** — `auth.invalid_credentials` est traduit
 *    selon le canal actuellement sélectionné (email ou téléphone).
 *    `auth.user_disabled` et `auth.user_locked` partagent
 *    `auth.errors.accountUnavailable`. Codes inconnus → message brut.
 *
 * ⚠️ **`organization` — `PublicOrganizationLookup`** — utilise
 *    `displayName`, `logoUrl`, `loginHeroText`, `countryCode`
 *    (`defaultCountry` PhoneInput). Le `theme` / `loginBackgroundUrl`
 *    sont gérés par le layout.
 *
 * ⚠️ **State contrôlé localement** — `channel`, `email`, `phoneE164`,
 *    `password` sont des `useState` internes. `onSubmit(values)`
 *    remonte les valeurs finales au flow à la soumission — pas de
 *    re-render parent à chaque frappe.
 *
 * Dépend de :
 *   - `framer-motion` (`motion`, `AnimatePresence`)
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link` — locale-aware)
 *   - `@/components/form/{email,phone,password}-input`
 *   - `@/components/form/{form-field,form-actions,form-error,form-help}`
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@hugeicons/core-free-icons` (`Mail01Icon`, `SmartPhone01Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/auth/flows/login-flow.tsx`
 *   - `app/[locale]/(auth)/login/page.tsx` (via flow)
 *   - `app/[locale]/(auth)/login/[slug]/page.tsx` (via flow)
 */

'use client';

import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Login03FreeIcons, Mail01Icon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Image from 'next/image';

import type { PublicOrganizationLookup } from '@workspace/contracts';

import { EmailInput } from '@/components/form/email-input';
import { FormActions } from '@/components/form/form-actions';
import { FormError, type FormErrorValue } from '@/components/form/form-error';
import { FormField } from '@/components/form/form-field';
import { FormHelp } from '@/components/form/form-help';
import { PasswordInput } from '@/components/form/password-input';
import { PhoneInput } from '@/components/form/phone-input';
import { Link } from '@/i18n/navigation';
import { ErrorCode } from '@/lib/api/errors';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Canal de connexion choisi par l'utilisateur via le switch.
 *
 *   - `'email'` — saisie d'un email (`LoginFormValues.email` rempli) ;
 *   - `'phone'` — saisie d'un téléphone E.164 (`LoginFormValues.phoneE164`
 *     rempli).
 *
 * ⚠️ **Choix EXPLICITE** — l'utilisateur bascule via le switch, on ne
 *    devine PAS le canal en cherchant `@` dans la valeur. Plus prévisible
 *    et accessible (`role="tablist"` avec `aria-selected`).
 */
export type LoginChannel = 'email' | 'phone';

/**
 * Valeurs remontées par `onSubmit` au flow.
 *
 * ⚠️ **`email` XOR `phoneE164`** — jamais les deux. Le flow traduit en
 *    body `LoginRequest` (`{ email, password }` OU `{ phoneE164, password }`).
 */
export interface LoginFormValues {
  /** Email — rempli si `channel === 'email'`. */
  email?: string;
  /** Téléphone E.164 — rempli si `channel === 'phone'`. */
  phoneE164?: string;
  /** Mot de passe (obligatoire, non vide). */
  password: string;
}

/**
 * Props du `<LoginForm>`.
 */
export interface LoginFormProps {
  /**
   * Organisation cible — `PublicOrganizationLookup` du backend
   * (`GET /v1/organizations/marketplace/:slug/lookup`). Si fourni :
   *   - header brandé (logo + displayName + loginHeroText) ;
   *   - lien « Créer un compte » pointe vers `/register/<slug>` ;
   *   - `defaultCountry` du `<PhoneInput>` utilise `countryCode`.
   */
  organization?: PublicOrganizationLookup;
  /**
   * Callback de soumission (déclenché par `<form onSubmit>`).
   * Le flow traduit en `useLogin().mutate()` + `orgSlug` conditionnel.
   */
  onSubmit: (values: LoginFormValues) => void;
  /**
   * Pendant la mutation — désactive le submit, l'input, le switch, et
   * affiche un spinner dans le bouton.
   */
  isPending?: boolean;
  /**
   * Message d'erreur (bannière inline au-dessus du switch) OU code
   * backend. `auth.invalid_credentials` est traduit via
   * `auth.errors.*` selon le canal actif. `null` = pas d'erreur.
   */
  error?: FormErrorValue;
  /** Callback qui efface l'erreur affichée. */
  onDismiss?: () => void;
  /**
   * Callback « Mot de passe oublié ? ». Reçoit le contact actuellement
   * sélectionné et saisi afin que le flow puisse pré-remplir le
   * formulaire de récupération. Si absent, le lien n'est PAS rendu.
   */
  onForgotPassword?: (contact: { email?: string; phoneE164?: string }) => void;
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
 * ⚠️ **Ordre fixe** — l'utilisateur voit « E-mail | Téléphone » dans
 *    cet ordre à chaque rendu. Un `.sort()` ou un ordre dynamique
 *    casserait la mémoire musculaire de l'utilisateur.
 *
 * ⚠️ **Icônes hugeicons** — `Mail01Icon` (canal email) et
 *    `SmartPhone01Icon` (canal phone). Affichées à gauche du label
 *    dans chaque bouton du switch.
 */
const CHANNEL_OPTIONS = [
  { value: 'email' as const, icon: Mail01Icon },
  { value: 'phone' as const, icon: SmartPhone01Icon },
];

/**
 * Mapping code backend → clé i18n `auth.errors.*` pour les erreurs
 * de login courantes.
 *
 * ⚠️ **Codes mappés ici** — `AUTH_USER_DISABLED` et
 *    `AUTH_USER_LOCKED` partagent le même message
 *    « Ce compte est temporairement indisponible ».
 *    `AUTH_INVALID_CREDENTIALS` est résolu séparément selon le canal
 *    actif (e-mail ou téléphone).
 *
 * ⚠️ **Fallback message brut** — un code backend absent du map (backend
 *    en avance, nouvelle erreur) affiche le message backend tel quel
 *    (pas de clé i18n manquante). Voir la logique `errorMessage` dans
 *    le composant.
 */
const LOGIN_ERROR_TRANSLATION_KEYS: Record<string, 'invalidCredentials' | 'accountUnavailable'> = {
  [ErrorCode.AUTH_USER_DISABLED]: 'accountUnavailable',
  [ErrorCode.AUTH_USER_LOCKED]: 'accountUnavailable',
};

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formulaire de login — switch Email/Téléphone animé + password.
 *
 * @example Login générique
 *   ```tsx
 *   <LoginForm
 *     onSubmit={(values) => login.mutate(values)}
 *     isPending={login.isPending}
 *     error={error}
 *     onForgotPassword={handleForgotPassword}
 *   />
 *   ```
 *
 * @example Login org-scoped (avec branding)
 *   ```tsx
 *   <LoginForm
 *     organization={orgLookup}
 *     onSubmit={(values) => login.mutate({ ...values, orgSlug: orgLookup.slug })}
 *     isPending={login.isPending}
 *     error={error}
 *   />
 *   ```
 */
export function LoginForm({
  organization,
  onSubmit,
  isPending = false,
  error,
  onDismiss,
  onForgotPassword,
  className,
}: LoginFormProps) {
  const t = useTranslations('auth.login');
  const errorsT = useTranslations('auth.errors');

  // ── State contrôlé localement ──────────────────────────────────────
  const [channel, setChannel] = useState<LoginChannel>('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  // ── Résolution du message d'erreur ────────────────────────────────
  // 1. Les identifiants invalides utilisent le message du canal actif.
  // 2. Si `error` est un autre code backend connu → clé i18n `auth.errors.*`.
  // 3. Code inconnu ou message déjà traduit → affichage brut.
  const errorKey =
    typeof error === 'string'
      ? ((error === ErrorCode.AUTH_INVALID_CREDENTIALS
          ? channel === 'phone'
            ? 'invalidPhoneCredentials'
            : 'invalidEmailCredentials'
          : (LOGIN_ERROR_TRANSLATION_KEYS[error] ?? error)) as Parameters<typeof errorsT>[0])
      : null;
  const errorMessage =
    typeof error === 'string' && errorKey && errorsT.has(errorKey) ? errorsT(errorKey) : error;

  // ── Validation côté client minimale ───────────────────────────────
  // Uniquement : password non vide + champ canal non vide.
  // La vraie validation (format email, format E.164) est backend.
  const canSubmit =
    password.length > 0 &&
    ((channel === 'email' && email.length > 0) || (channel === 'phone' && phone.length > 0));

  // ── Soumission ────────────────────────────────────────────────────
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit || isPending) return;
    onSubmit(
      channel === 'email' ? { email: email.trim(), password } : { phoneE164: phone, password },
    );
  };

  // ── Lien inscription (org-scoped ou générique) ────────────────────
  const signUpHref = organization
    ? (`/register/${organization.slug}` as const)
    : ('/register' as const);

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-8', className)} noValidate>
      {/* ════════════════════════════════════════════════════════════════
       *  HEADER — LEFT-ALIGNED (pas centré)
       * ════════════════════════════════════════════════════════════════ */}
      <header className="space-y-3 text-left">
        {organization ? (
          <>
            {organization.logoUrl && (
              <Image
                src={organization.logoUrl}
                alt={organization.displayName}
                className="ring-border size-14 rounded-full object-cover ring-2"
                loading="eager"
              />
            )}
            <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.2em]">
              {t('signingInto')}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">{organization.displayName}</h1>
            {organization.loginHeroText && (
              <p className="text-muted-foreground max-w-sm text-sm">{organization.loginHeroText}</p>
            )}
          </>
        ) : (
          <>
            <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.2em]">
              {t('eyebrow')}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">{t('title')}</h1>
            <p className="text-muted-foreground max-w-sm text-sm">{t('description')}</p>
          </>
        )}
      </header>

      {/* ── Erreur inline ────────────────────────────────────────────── */}
      <AnimatePresence initial={false}>
        {errorMessage && <FormError error={errorMessage} onDismiss={onDismiss} />}
      </AnimatePresence>

      {/* ── Switch canal ─────────────────────────────────────────────── */}
      <div className="space-y-2">
        <ChannelSwitch value={channel} onChange={setChannel} disabled={isPending} />
        <FormHelp>{t('channelHint')}</FormHelp>
      </div>

      {/* ── Champs ──────────────────────────────────────────────────── */}
      <div className="space-y-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={channel}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            {channel === 'email' ? (
              <FormField id="login-email" label={t('email.label')} required>
                <EmailInput
                  id="login-email"
                  value={email}
                  onChange={setEmail}
                  placeholder={t('email.placeholder')}
                  autoComplete="username"
                  disabled={isPending}
                  required
                />
              </FormField>
            ) : (
              <FormField id="login-phone" label={t('phone.label')} required>
                <PhoneInput
                  id="login-phone"
                  value={phone}
                  onChange={setPhone}
                  defaultCountry={organization?.countryCode ?? 'CM'}
                  placeholder={t('phone.placeholder')}
                  disabled={isPending}
                  required
                />
              </FormField>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Password — lien forgot à côté du label via `action` */}
        <FormField
          id="login-password"
          label={t('password.label')}
          required
          action={
            onForgotPassword && (
              <button
                type="button"
                onClick={() =>
                  onForgotPassword(
                    channel === 'email' ? { email: email.trim() } : { phoneE164: phone },
                  )
                }
                disabled={isPending}
                className="text-primary text-xs font-medium underline-offset-4 transition-colors hover:underline disabled:cursor-not-allowed"
              >
                {t('forgotPassword')}
              </button>
            )
          }
        >
          <PasswordInput
            id="login-password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            placeholder={t('password.placeholder')}
            disabled={isPending}
          />
        </FormField>
      </div>

      {/* ── Actions — CTA full-width + lien inscription en dessous ────
       *  L'icône flèche (ArrowRight01Icon) est le défaut de FormActions,
       *  remplacée par un spinner pendant `isPending`. */}
      <FormActions
        submitLabel={t('submit')}
        pendingLabel={t('submitting')}
        isPending={isPending}
        disabled={!canSubmit}
        fullWidth
        submitIcon={Login03FreeIcons}
        submitClassName="h-12 rounded-md text-base font-medium shadow-sm transition-shadow hover:shadow-md"
      >
        <p className="text-muted-foreground text-center text-sm">
          {t('noAccount')}{' '}
          <Link
            href={signUpHref}
            className="text-primary font-medium underline-offset-4 transition-colors hover:underline"
          >
            {t('signUp')}
          </Link>
        </p>
      </FormActions>

      {/* ── Footnote sécurité ───────────────────────────────────────── */}
      <p className="text-muted-foreground/70 text-center text-xs">{t('securityNotice')}</p>
    </form>
  );
}

LoginForm.displayName = 'LoginForm';

// ════════════════════════════════════════════════════════════════════════════
// ChannelSwitch — pill rounded-full animé (framer-motion)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props internes de `<ChannelSwitch>`.
 */
interface ChannelSwitchProps {
  /** Canal actuellement sélectionné. */
  value: LoginChannel;
  /** Callback de changement — reçoit le nouveau canal. */
  onChange: (next: LoginChannel) => void;
  /** `true` = switch désactivé (mutation en cours). */
  disabled?: boolean;
}

/**
 * Switch à 2 positions (Email ⇄ Téléphone) — indicateur coulissant.
 *
 * ⚠️ **`role="tablist"` + `role="tab"` + `aria-selected`** — sémantique
 *    d'un choix A/B (pas `switch` qui est on/off). Chaque bouton est
 *    un onglet cliquable, l'`aria-selected` indique lequel est actif.
 *    Un lecteur d'écran annonce « Onglet E-mail, sélectionné ».
 *
 * ⚠️ **`layoutId` framer-motion** — l'indicateur (`bg-background`
 *    `shadow-sm`) coulisse entre les 2 positions via le partage du
 *    `layoutId="login-channel-indicator"`. Spring rapide
 *    (`stiffness: 400, damping: 30`) = mouvement vif sans rebond
 *    visible. Aucun state local — `framer-motion` gère l'animation
 *    inter-positions.
 *
 * ⚠️ **`AnimatePresence mode="wait"`** — c'est le PARENT (LoginForm)
 *    qui gère l'animation du champ (email → phone), pas ce composant.
 *    Le switch lui-même n'anime QUE son indicateur.
 *
 * ⚠️ **Pill `rounded-full`** — le conteneur `bg-muted` et l'indicateur
 *    partagent `rounded-full`. Cohérent avec les inputs (`h-12
 *    rounded-full`) et le CTA du form.
 *
 * ⚠️ **Icônes toujours visibles** — `Mail01Icon` / `SmartPhone01Icon`
 *    à gauche du label, colorées selon l'état actif (`text-foreground`
 *    actif, `text-muted-foreground` inactif). Le z-index (`relative
 *    z-10`) garantit que l'icône et le label sont AU-DESSUS de
 *    l'indicateur coulissant (`absolute inset-0`).
 */
function ChannelSwitch({ value, onChange, disabled }: ChannelSwitchProps) {
  const t = useTranslations('auth.login');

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
                layoutId="login-channel-indicator"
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
