/**
 * Rôle : **Formulaire de nouveau mot de passe — présentation pure**
 * (étape 3 du flow password-reset, 3 étapes). Transparent (aucun
 * fond, aucune bordure, aucun padding externe) — le layout
 * `(auth)/layout.tsx` rend la card et le hero.
 *
 * **Contexte** — l'utilisateur a vérifié le code à 6 chiffres à
 * l'étape 2 (`/password/reset`). Le backend lui a retourné un
 * `resetToken` (HMAC signé, TTL 10 min) que le flow a stocké en
 * `sessionStorage`. Il saisit maintenant un **nouveau mot de passe**
 * + confirmation. Sur succès, le hook `usePasswordResetConfirm`
 * révoque TOUTES les sessions backend et redirige vers
 * `/login?reset=1`.
 *
 * **Layout — 4 blocs verticaux** (`gap-8` entre eux) :
 *
 *   1. **Header LEFT-ALIGNED** — eyebrow uppercase + titre `text-3xl`
 *      + description (« Choisissez un nouveau mot de passe »).
 *   2. **Nouveau mot de passe** — `PasswordInput` avec force +
 *      checklist (guide utile, l'utilisateur choisit un NOUVEAU
 *      mot de passe).
 *   3. **Confirmer le mot de passe** — `PasswordInput` sans
 *      checklist, avec erreur inline si mismatch.
 *   4. **Actions** — CTA `Réinitialiser` `h-12 rounded-md` + lien
 *      « Retour à la connexion ».
 *
 * ⚠️ **Pas d'input OTP** — le code a été consommé à l'étape 2
 *    (`/password/reset`). Un input « code » ici serait trompeur
 *    (le backend rejetterait avec `auth.challenge_expired`). Le
 *    `resetToken` remplace le code.
 *
 * ⚠️ **Pas d'email/phone** — le `resetToken` porte `userId` signé
 *    HMAC. Le backend retrouve l'utilisateur sans PII supplémentaire.
 *    Le flow a déjà le token en `sessionStorage` (lu une seule fois
 *    au mount) et l'injecte dans `mutate()`. **Ce composant ne
 *    voit JAMAIS le token** — c'est une présentation pure.
 *
 * ⚠️ **Validation mismatch inline** — si `confirmPassword !==
 *    newPassword`, un message s'affiche sous le champ confirm (via
 *    `PasswordInput.error`). Pas besoin de soumettre pour le voir —
 *    feedback immédiat.
 *
 * ⚠️ **`canSubmit` strict** — disabled tant que :
 *      - `passwordScore !== 5` (toutes les règles GUC passent) ;
 *      - `confirmPassword === newPassword` ET non vide ;
 *      - `!isPending`.
 *    Évite les 400 `auth.password_weak` évitables (mieux vaut
 *    bloquer côté UI avec un message contextuel que laisser partir
 *    un round-trip).
 *
 * ⚠️ **Politique du backend non dupliquée** — `PASSWORD_RULES`
 *    (importé de `password-input`) est une **aide UX**, pas la
 *    source de vérité. Le backend `PasswordService.validate()`
 *    applique la politique complète (dictionnaire, similarité avec
 *    l'email, historique) — ses rejets remontent en 400
 *    `auth.password_weak` et sont relayés par le flow via
 *    `err.problem.detail`. Le form ne tente PAS de pré-valider la
 *    politique complète.
 *
 * ⚠️ **Aucune navigation** — pas de `useRouter`, pas de
 *    `router.push()`. La redirection `/login?reset=1` est faite par
 *    `usePasswordResetConfirm.onSuccess` (côté hook). Le form se
 *    contente de remonter `{ newPassword }` via `onSubmit`.
 *
 * ⚠️ **Décision design `rounded-md`** — le CTA est `rounded-md`
 *    (pas `rounded-full` ni `rounded-xl`). Cohérent avec
 *    `verify-reset-code-form.tsx`, `verify-form.tsx` et
 *    `forgot-password-form.tsx`.
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/components/form/password-input` (`PasswordInput`,
 *     `PASSWORD_RULES`)
 *   - `@/components/form/form-field` (`FormField`)
 *   - `@/components/form/form-error` (`FormError`)
 *   - `@/components/form/form-actions` (`FormActions`)
 *   - `@hugeicons/core-free-icons` (`CheckmarkCircle02Icon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/auth/flows/reset-password-flow.tsx`
 *   - `app/[locale]/(auth)/password/new/page.tsx` (via flow)
 *
 * Migrations d'origine : `0002_identity` (users, user_sessions).
 */

'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';

import { StepIndicator } from '@/components/common/step-indicator';
import { FormActions } from '@/components/form/form-actions';
import { FormError, type FormErrorValue } from '@/components/form/form-error';
import { FormField } from '@/components/form/form-field';
import { PASSWORD_RULES, PasswordInput } from '@/components/form/password-input';
import { Link } from '@/i18n/navigation';
import { cn } from '@workspace/ui/lib/utils';
import { AnimatePresence } from 'framer-motion';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Valeurs remontées par `onSubmit` au flow.
 *
 * ⚠️ **Pas de `resetToken`** dans les valeurs — le flow le lit de
 *    `sessionStorage` (il est le SEUL à connaître la clé). Séparation
 *    des concerns : le form gère les inputs utilisateur, le flow
 *    gère le token et l'appel backend.
 *
 * ⚠️ **Pas de `email` / `phoneE164`** — le backend identifie
 *    l'utilisateur via le `resetToken`, pas besoin de PII.
 */
export interface ResetPasswordFormValues {
  /**
   * Nouveau mot de passe en clair (respecte les 5 règles GUC côté
   * UI — la politique complète est vérifiée côté backend).
   */
  newPassword: string;
}

/**
 * Props du `<ResetPasswordForm>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut**.
 */
export interface ResetPasswordFormProps {
  /**
   * Callback de soumission — reçoit `{ newPassword }`. Le flow
   * ajoute `resetToken` (lu en `sessionStorage`) et transmet à
   * `usePasswordResetConfirm.mutate()`.
   *
   * ⚠️ **Le form ne fait aucune requête** — c'est le flow qui
   *    orchestre `usePasswordResetConfirm`. Le form est
   *    **présentation pure**.
   */
  onSubmit: (values: ResetPasswordFormValues) => void;

  /**
   * `true` pendant la mutation (`usePasswordResetConfirm.isPending`)
   * — désactive les 2 inputs password et le CTA. Le bouton CTA
   * affiche un spinner (géré par `FormActions`).
   */
  isPending?: boolean;

  /**
   * Message d'erreur backend (clé i18n `auth.errors.*` OU message
   * brut). `null` = pas d'erreur, la bannière est masquée.
   *
   * ⚠️ **Cas typiques relayés par le flow** :
   *      - `auth.password_weak` — politique backend non respectée
   *        (`err.problem.detail` contient la liste des règles non
   *        satisfaites) ;
   *      - `auth.reset_token_invalid` — token expiré/invalide
   *        (**NORMALEMENT absorbé par le flow** qui redirige vers
   *        `/password/forgot`, donc rarement visible ici) ;
   *      - `5xx` / network — « Service indisponible, réessayez ».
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
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formulaire de nouveau mot de passe — 2 champs + CTA.
 *
 * @example Utilisation basique
 *   ```tsx
 *   <ResetPasswordForm
 *     onSubmit={({ newPassword }) => confirm.mutate({
 *       resetToken: token, // ← géré par le flow
 *       newPassword,
 *     })}
 *     isPending={confirm.isPending}
 *     error={error}
 *   />
 *   ```
 *
 * @example Avec gestion d'erreur contextuelle
 *   ```tsx
 *   const [error, setError] = useState<string | null>(null);
 *   const confirm = usePasswordResetConfirm({
 *     onError: (raw) => setError(toApiError(raw).problem.detail ?? 'Erreur'),
 *   });
 *
 *   <ResetPasswordForm
 *     onSubmit={({ newPassword }) => confirm.mutate({ resetToken, newPassword })}
 *     isPending={confirm.isPending}
 *     error={error}
 *   />
 *   ```
 */
export function ResetPasswordForm({
  onSubmit,
  isPending = false,
  error,
  onDismiss,
  className,
}: ResetPasswordFormProps) {
  const t = useTranslations('auth.resetPassword');

  // ── State local — contrôlé ────────────────────────────────────────
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // ── Validation dérivée (pas de state — calcul à chaque render) ────
  //
  // ⚠️ **Pas de `useEffect` pour synchroniser** — les validations
  //    sont dérivées des inputs à chaque render. Mettre
  //    `passwordValid` en state créerait un bug classique de
  //    désynchronisation (mise à jour asynchrone de `useState`).
  const passwordScore = PASSWORD_RULES.filter((rule) => rule.test(newPassword)).length;
  const passwordValid = passwordScore === PASSWORD_RULES.length;

  const passwordMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  const canSubmit = passwordValid && confirmPassword.length > 0 && !passwordMismatch && !isPending;

  // ── Handlers ─────────────────────────────────────────────────────
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({ newPassword });
  };

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-8', className)} noValidate>
      <StepIndicator
        steps={[
          { id: 'request', label: t('steps.request') },
          { id: 'verify', label: t('steps.verify') },
          { id: 'newPassword', label: t('steps.newPassword') },
        ]}
        currentStep="newPassword"
        orientation="horizontal"
        size="sm"
      />

      {/* ══════════════════════════════════════════════════════════════
       *  HEADER — LEFT-ALIGNED
       * ══════════════════════════════════════════════════════════════ */}
      <header className="space-y-3 text-left">
        <p className="text-primary text-[11px] font-bold uppercase tracking-[0.12em]">
          {t('eyebrow')}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground max-w-sm text-sm">{t('description')}</p>
      </header>

      {/* ══════════════════════════════════════════════════════════════
       *  BANNIÈRE ERREUR — au-dessus des inputs (visibilité max)
       * ══════════════════════════════════════════════════════════════ */}
      <AnimatePresence initial={false}>
        {error && <FormError error={error} onDismiss={onDismiss} />}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════════════════
       *  NOUVEAU MOT DE PASSE — force + checklist
       * ══════════════════════════════════════════════════════════════ */}
      <FormField id="reset-new-password" label={t('newPassword.label')} required>
        <PasswordInput
          id="reset-new-password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          placeholder={t('newPassword.placeholder')}
          disabled={isPending}
          showStrength
          showChecklist
        />
      </FormField>

      {/* ══════════════════════════════════════════════════════════════
       *  CONFIRMER LE MOT DE PASSE — erreur inline si mismatch
       * ══════════════════════════════════════════════════════════════ */}
      <FormField id="reset-confirm-password" label={t('confirmPassword.label')} required>
        <PasswordInput
          id="reset-confirm-password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          placeholder={t('confirmPassword.placeholder')}
          disabled={isPending}
          error={passwordMismatch ? t('confirmPassword.mismatch') : undefined}
        />
      </FormField>

      {/* ══════════════════════════════════════════════════════════════
       *  ACTIONS — CTA rounded-md + lien retour connexion
       * ══════════════════════════════════════════════════════════════ */}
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

      {/* ══════════════════════════════════════════════════════════════
       *  FOOTNOTE SÉCURITÉ — rappel utilisateur
       * ══════════════════════════════════════════════════════════════ */}
      <p className="text-muted-foreground/70 text-center text-xs">{t('securityNotice')}</p>
    </form>
  );
}

ResetPasswordForm.displayName = 'ResetPasswordForm';
