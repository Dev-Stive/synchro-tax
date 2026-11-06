/**
 * Rôle : **Formulaire d'inscription — présentation pure**. Transparent
 * (aucun fond, aucune bordure, aucun padding externe) — le layout
 * `(auth)/layout.tsx` rend la card et le hero.
 *
 * **Champs — STRICTEMENT le contrat `RegisterSchema`** :
 *   - `fullName` — nom complet, min 2 chars après trim ;
 *   - `email` **ET** `phoneE164` — les deux affichés simultanément,
 *     tous les deux requis par l'UI (le backend accepte au moins un
 *     des deux, l'UI exige les deux pour une meilleure UX de
 *     vérification / récupération de compte) ;
 *   - `password` — politique GUC (12 chars + complexité) ;
 *   - `acceptedConsents` — 2 checkboxes (CGU + politique de
 *     confidentialité).
 *
 * **Pas de NIU / RCCM / legalForm** — hors scope du contrat
 * `RegisterSchema` (viendront dans un formulaire d'enrichissement
 * post-login, `KYC` / `business_party` setup).
 *
 * **Pas de switch Email ⇄ Téléphone** — les DEUX canaux sont affichés
 * simultanément dans la section « Identité ». Le user renseigne tout
 * en une passe (email **et** téléphone). L'email est l'identifiant
 * principal, le téléphone l'identifiant secondaire + canal OTP
 * préféré.
 *
 * **Layout — 4 blocs verticaux** (`gap-8` entre eux) :
 *
 *   1. **Header LEFT-ALIGNED** (brandé si `organization`) — eyebrow
 *      uppercase + titre `text-3xl` + description.
 *   2. **Section « Identité »** — eyebrow + titre + description,
 *      puis fullName / email + phone (2-col) / password.
 *   3. **Section « Consentements »** — séparateur `border-t`, eyebrow
 *      + titre + description, puis 2 checkboxes obligatoires.
 *   4. **Actions** — CTA `h-12 rounded-md` avec icône check +
 *      lien « Déjà un compte ? » en dessous.
 *
 * ⚠️ **Sections avec séparateurs visuels** — pattern repris du
 *    register-form du collègue (`border-t border-border pt-6`
 *    entre sections). Adapté aux tokens Tailwind, sans hex
 *    hardcodés.
 *
 * ⚠️ **`canSubmit` strict** — bouton disabled tant que :
 *      - `fullName.trim().length >= 2` ;
 *      - `passwordScore === 5` (toutes les règles `PASSWORD_RULES`
 *        passent — 12 chars + maj + min + chiffre + spécial) ;
 *      - `email.trim().length > 0` ;
 *      - `phone.length > 0` (E.164 complet) ;
 *      - les 2 consentements sont cochés.
 *    Évite les 400/422 évitables.
 *
 * ⚠️ **PasswordInput — force + checklist activés** — contrairement
 *    au login (user connaît déjà son password), le register guide
 *    la création. `showStrength` + `showChecklist` affichent la
 *    barre colorée et les 5 règles avec ✓/✗.
 *
 * ⚠️ **Consentements — structure `Label htmlFor + Link séparé`** —
 *    cliquer sur le texte du label toggle le checkbox. Le lien
 *    « Lire le document » est VISUELLEMENT séparé (ligne en
 *    dessous), donc cliquer dessus n'ouvre PAS le toggle —
 *    comportement attendu.
 *
 * ⚠️ **`organization` — `PublicOrganizationLookup`** — si fourni :
 *      - header brandé (logo + displayName + loginHeroText) ;
 *      - lien « Se connecter » pointe vers `/login/<slug>` ;
 *      - `defaultCountry` du `<PhoneInput>` utilise `countryCode`.
 *
 * ⚠️ **Redirection post-succès — HORS FORM** — `useRegister` (côté
 *    flow) redirige vers `/verify?email=...&phone=...&org=...`
 *    sur succès. Le form n'a AUCUNE logique de navigation.
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/components/form/{email,phone,password}-input`
 *   - `@/components/form/{form-field,form-actions,form-error}`
 *   - `@/components/form/password-input` (`PASSWORD_RULES`)
 *   - `@/lib/constants/consents` (`CONSENT_METADATA`,
 *     `CONSENT_ORDER`, `CURRENT_CONSENT_VERSIONS`, `ConsentType`)
 *   - `@workspace/ui/components/input-group` (`InputGroup`,
 *     `InputGroupAddon`, `InputGroupInput`)
 *   - `@hugeicons/core-free-icons` (`CheckmarkCircle02Icon`,
 *     `UserIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/auth/flows/register-flow.tsx`
 *   - `app/[locale]/(auth)/register/page.tsx` (via flow)
 *   - `app/[locale]/(auth)/register/[slug]/page.tsx` (via flow)
 */

'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { CheckmarkCircle02Icon, UserIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { PublicOrganizationLookup } from '@workspace/contracts';

import { EmailInput } from '@/components/form/email-input';
import { FormActions } from '@/components/form/form-actions';
import { FormError, type FormErrorValue } from '@/components/form/form-error';
import { FormField } from '@/components/form/form-field';
import { PASSWORD_RULES, PasswordInput } from '@/components/form/password-input';
import { PhoneInput } from '@/components/form/phone-input';
import { Link } from '@/i18n/navigation';
import {
  CONSENT_METADATA,
  CONSENT_ORDER,
  CURRENT_CONSENT_VERSIONS,
  type ConsentType,
} from '@/lib/constants/consents';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@workspace/ui/components/input-group';
import { cn } from '@workspace/ui/lib/utils';
import { AnimatePresence } from 'framer-motion';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Valeurs remontées par `onSubmit` au flow.
 *
 * ⚠️ **`email` ET `phoneE164` — tous deux requis** — le register
 *    affiche les deux canaux simultanément et exige les deux. Le
 *    backend accepte au moins un, mais l'UX impose les deux pour
 *    faciliter la vérification et la récupération de compte.
 *
 * ⚠️ **`acceptedConsents` — déjà formaté contrat** — le form
 *    construit l'array complet (`{ consent, documentVersion }[]`)
 *    à partir des 2 booléens + `CURRENT_CONSENT_VERSIONS`. Le flow
 *    n'a PAS à reformater.
 */
export interface RegisterFormValues {
  /** Nom complet (min 2 chars). */
  fullName: string;
  /** Email (obligatoire — identifiant principal). */
  email: string;
  /** Téléphone E.164 complet (obligatoire — identifiant secondaire). */
  phoneE164: string;
  /** Mot de passe (respecte les 5 règles). */
  password: string;
  /** Consentements formatés contrat (exactement 2 entrées). */
  acceptedConsents: Array<{
    consent: ConsentType;
    documentVersion: string;
  }>;
}

/**
 * Props du `<RegisterForm>`.
 */
export interface RegisterFormProps {
  /** Organisation cible (branding + `defaultCountry` + lien login). */
  organization?: PublicOrganizationLookup;
  /** Callback de soumission. */
  onSubmit: (values: RegisterFormValues) => void;
  /** Pendant la mutation — désactive inputs + CTA. */
  isPending?: boolean;
  /** Erreur backend complète pour afficher titre et détails de validation. */
  error?: FormErrorValue;
  /** Callback qui efface l'erreur affichée. */
  onDismiss?: () => void;
  /** Classe CSS additionnelle sur le `<form>`. */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formulaire d'inscription — sections identité + consentements, email
 * et téléphone affichés ensemble.
 *
 * @example Register générique
 *   ```tsx
 *   <RegisterForm
 *     onSubmit={(values) => register.mutate({ ...values, locale: 'fr' })}
 *     isPending={register.isPending}
 *     error={error}
 *   />
 *   ```
 *
 * @example Register org-scoped
 *   ```tsx
 *   <RegisterForm
 *     organization={orgLookup}
 *     onSubmit={(values) => register.mutate({ ...values, locale: 'fr', orgSlug: orgLookup.slug })}
 *     isPending={register.isPending}
 *     error={error}
 *   />
 *   ```
 */
export function RegisterForm({
  organization,
  onSubmit,
  isPending = false,
  error,
  onDismiss,
  className,
}: RegisterFormProps) {
  const t = useTranslations('auth.register');
  const errorsT = useTranslations('auth.errors');

  // ── Résolution du message d'erreur ────────────────────────────────
  const errorMessage =
    typeof error === 'string' && errorsT.has(error as Parameters<typeof errorsT>[0])
      ? errorsT(error as Parameters<typeof errorsT>[0])
      : error;

  // ── State contrôlé localement ──────────────────────────────────────
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  // ── Validation côté client ────────────────────────────────────────
  const passwordScore = PASSWORD_RULES.filter((r) => r.test(password)).length;
  const passwordValid = passwordScore === PASSWORD_RULES.length;

  const canSubmit =
    fullName.trim().length >= 2 &&
    passwordValid &&
    email.trim().length > 0 &&
    phone.length > 0 &&
    acceptTerms &&
    acceptPrivacy;

  // ── Soumission ────────────────────────────────────────────────────
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit || isPending) return;

    // Format contrat — 2 entrées, versions courantes.
    const acceptedConsents: RegisterFormValues['acceptedConsents'] = CONSENT_ORDER.map(
      (consent) => ({
        consent,
        documentVersion: CURRENT_CONSENT_VERSIONS[consent],
      }),
    );

    onSubmit({
      fullName: fullName.trim(),
      email: email.trim(),
      phoneE164: phone,
      password,
      acceptedConsents,
    });
  };

  // ── Lien « Se connecter » (org-scoped ou générique) ────────────────
  const signInHref = organization ? (`/login/${organization.slug}` as const) : ('/login' as const);

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-8', className)} noValidate>
      {/* ════════════════════════════════════════════════════════════════
       *  HEADER — LEFT-ALIGNED (brandé ou générique)
       * ════════════════════════════════════════════════════════════════ */}
      <header className="space-y-3 text-left">
        {organization ? (
          <>
            {organization.logoUrl && (
              <img
                src={organization.logoUrl}
                alt={organization.displayName}
                className="ring-border size-14 rounded-full object-cover ring-2"
                loading="eager"
              />
            )}
            <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
              {t('signingUpTo')}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">{organization.displayName}</h1>
            {organization.loginHeroText && (
              <p className="text-muted-foreground max-w-sm text-sm">{organization.loginHeroText}</p>
            )}
          </>
        ) : (
          <>
            <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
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

      {/* ════════════════════════════════════════════════════════════════
       *  SECTION 1 — IDENTITÉ (fullName + email + phone + password)
       * ════════════════════════════════════════════════════════════════ */}
      <section className="space-y-5">
        <div className="space-y-1">
          <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
            {t('sections.identity.eyebrow')}
          </p>
          <h2 className="text-foreground text-lg font-semibold">{t('sections.identity.title')}</h2>
          {t.has('sections.identity.description') && (
            <p className="text-muted-foreground text-sm">{t('sections.identity.description')}</p>
          )}
        </div>

        {/* FullName — inline InputGroup avec icône User */}
        <FormField id="register-fullName" label={t('fullName.label')} required>
          <InputGroup
            className={cn(
              'border-input bg-background shadow-xs h-12 rounded-md px-1 transition-shadow',
              'has-[[data-slot=input-group-control]:focus-visible]:border-ring',
              'has-[[data-slot=input-group-control]:focus-visible]:ring-2',
              'has-[[data-slot=input-group-control]:focus-visible]:ring-ring/20',
              'focus-within:shadow-md',
            )}
          >
            <InputGroupAddon align="inline-start" className="pl-3">
              <HugeiconsIcon
                icon={UserIcon}
                className="text-muted-foreground size-4"
                aria-hidden="true"
              />
            </InputGroupAddon>
            <InputGroupInput
              id="register-fullName"
              name="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t('fullName.placeholder')}
              autoComplete="name"
              required
              disabled={isPending}
              className="h-12 text-sm"
            />
          </InputGroup>
        </FormField>

        {/* Email + Phone — les deux affichés, 2-col sur desktop */}
        <FormField
          id="register-email"
          label={t('email.label')}
          description={t('email.hint')}
          required
        >
          <EmailInput
            id="register-email"
            value={email}
            onChange={setEmail}
            placeholder={t('email.placeholder')}
            autoComplete="email"
            disabled={isPending}
            required
          />
        </FormField>

        <FormField
          id="register-phone"
          label={t('phone.label')}
          description={t('phone.hint')}
          required
        >
          <PhoneInput
            id="register-phone"
            value={phone}
            onChange={setPhone}
            defaultCountry={organization?.countryCode ?? 'CM'}
            placeholder={t('phone.placeholder')}
            disabled={isPending}
            required
          />
        </FormField>

        {/* Password — force + checklist activés */}
        <FormField id="register-password" label={t('password.label')} required>
          <PasswordInput
            id="register-password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            placeholder={t('password.placeholder')}
            disabled={isPending}
            showStrength
            showChecklist
          />
        </FormField>
      </section>

      {/* ════════════════════════════════════════════════════════════════
       *  SECTION 2 — CONSENTEMENTS (séparateur visuel border-t)
       * ════════════════════════════════════════════════════════════════ */}
      <section className="border-border space-y-5 border-t pt-6">
        <div className="space-y-1">
          <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
            {t('sections.consents.eyebrow')}
          </p>
          <h2 className="text-foreground text-lg font-semibold">{t('sections.consents.title')}</h2>
          {t.has('sections.consents.description') && (
            <p className="text-muted-foreground text-sm">{t('sections.consents.description')}</p>
          )}
        </div>

        <fieldset className="space-y-3">
          <legend className="sr-only">{t('consents.legend')}</legend>

          {CONSENT_ORDER.map((consent) => {
            const meta = CONSENT_METADATA[consent];
            const checked = consent === 'terms_of_use' ? acceptTerms : acceptPrivacy;
            const onCheckedChange = consent === 'terms_of_use' ? setAcceptTerms : setAcceptPrivacy;
            const id = `register-consent-${consent}`;
            const labelKey = meta.labelKey as Parameters<typeof t>[0];
            const documentLinkKey = meta.documentLinkKey as Parameters<typeof t>[0];

            return (
              <div key={consent} className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id={id}
                  checked={checked}
                  onChange={(e) => onCheckedChange(e.target.checked)}
                  disabled={isPending}
                  className="accent-primary mt-0.5 size-4 shrink-0 cursor-pointer rounded"
                />

                <div className="flex-1 space-y-1">
                  <label htmlFor={id} className="block cursor-pointer text-sm leading-snug">
                    {t.has(labelKey) ? t(labelKey) : meta.labelFallback}
                  </label>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Link
                      href={meta.documentHref}
                      target="_blank"
                      className="text-primary font-medium underline-offset-4 transition-colors hover:underline"
                    >
                      {t.has(documentLinkKey) ? t(documentLinkKey) : 'Lire le document'}
                    </Link>
                    <span aria-hidden="true" className="text-muted-foreground/50">
                      ·
                    </span>
                    <span className="text-muted-foreground font-mono">
                      v{CURRENT_CONSENT_VERSIONS[consent]}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </fieldset>
      </section>

      {/* ── Actions — CTA + lien « Déjà un compte ? » ───────────────── */}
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
          {t('alreadyAccount')}{' '}
          <Link
            href={signInHref}
            className="text-primary font-medium underline-offset-4 transition-colors hover:underline"
          >
            {t('signIn')}
          </Link>
        </p>
      </FormActions>

      {/* ── Footnote sécurité ───────────────────────────────────────── */}
      <p className="text-muted-foreground/70 text-center text-xs">{t('securityNotice')}</p>
    </form>
  );
}

RegisterForm.displayName = 'RegisterForm';
