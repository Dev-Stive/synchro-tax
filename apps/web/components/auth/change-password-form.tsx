/**
 * Rôle : **Formulaire de changement / définition de mot de passe —
 * présentation pure**. Transparent (aucun fond, aucune bordure,
 * aucun padding externe) — la page `me/security/password` rend une
 * card autour (voir `page.tsx`).
 *
 * **2 modes** (contrôlés par le flow, prop `mode`) :
 *
 *   1. **`mode="change"`** (défaut) — compte avec mot de passe
 *      existant. Affiche 3 champs : `currentPassword` + `newPassword`
 *      + `confirmPassword`.
 *
 *   2. **`mode="set"`** — compte OAuth-only (`passwordHash IS NULL`
 *      en DB). Affiche 2 champs : `newPassword` + `confirmPassword`
 *      (pas de `currentPassword` — il n'y en a pas).
 *
 * Le flow **auto-détecte** le bon mode au 1er submit :
 *   - `mode="change"` + `404 auth.invalid_credentials` → mauvais mot
 *     de passe actuel (l'user reste en mode `change` et corrige) ;
 *   - `mode="change"` + `400 auth.password_change_invalid` → l'user
 *     n'a PAS de mot de passe → flow bascule en `mode="set"` +
 *     bannière info « Ce compte n'a pas encore de mot de passe… » ;
 *   - `mode="set"` + `400 auth.password_change_required` → l'user a
 *     un mot de passe → flow bascule en `mode="change"` + bannière
 *     info « Ce compte a déjà un mot de passe… ».
 *
 * **Layout — 6 blocs verticaux** (`gap-6` entre eux) :
 *
 *   1. **Bannière erreur** (rouge, `<FormError>` wrappé dans
 *      `<AnimatePresence>` pour l'animation exit).
 *   2. **Bannière succès** (vert, après mutation réussie).
 *   3. **Bannière info** (bleu, après auto-switch de mode).
 *   4. **Champs** (2 ou 3 selon `mode`) — `PasswordInput` avec force
 *      + checklist sur `newPassword` uniquement.
 *   5. **Actions** — CTA `rounded-md` `h-12` + lien « Vous n'avez pas
 *      encore de mot de passe ? » / « Vous avez déjà un mot de
 *      passe ? » (mode switch).
 *   6. **Footnote sécurité** — rappel muted.
 *
 * ⚠️ **Pas de header dans le form** — contrairement aux forms auth
 *    (login, register, reset…), ce form est rendu dans une **page
 *    authentifiée** `me/security/password`. C'est la PAGE qui porte
 *    le header (eyebrow + titre + description). Le form reste
 *    présentation pure des champs + actions.
 *
 * ⚠️ **`canSubmit` strict** — disabled tant que :
 *      - `newPassword` respecte les 5 règles GUC (`PASSWORD_RULES`) ;
 *      - `confirmPassword === newPassword` ET non vide ;
 *      - `currentPassword.length > 0` (mode `change` uniquement) ;
 *      - `!isPending`.
 *    Évite les 400 `auth.password_weak` / `auth.password_change_required`
 *    évitables.
 *
 * ⚠️ **Pas de vérification backend pré-emptive** — `PASSWORD_RULES`
 *    est une **aide UX**, pas la politique complète (dictionnaire,
 *    similarité email, historique). Le backend `PasswordService.validate()`
 *    applique la vraie politique — ses rejets remontent en 400
 *    `auth.password_weak` et sont affichés tel quel par le flow via
 *    `err.problem.detail`.
 *
 * ⚠️ **`info` — bannière après auto-switch** — affichée par le flow
 *    quand la détection automatique a changé le mode (ex. compte
 *    OAuth-only détecté). Bleu ciel (informative), **PAS** rouge
 *    (destructive) — ce n'est pas une erreur, c'est une clarification.
 *
 * ⚠️ **`success` — bannière persistante** — reste affichée jusqu'à
 *    ce que l'user retente un submit (le flow reset `success` avant
 *    chaque `mutate`). Message adapté au contexte :
 *      - `wasFirstPassword: true` → « Mot de passe défini. Toutes
 *        vos autres sessions ont été déconnectées. » ;
 *      - `wasFirstPassword: false` → « Mot de passe modifié. X
 *        session(s) déconnectée(s). » (pluriel ICU).
 *
 * ⚠️ **`onSwitchMode` — lien explicite** — permet à l'user de forcer
 *    le mode sans attendre l'auto-détection (ex. compte OAuth-only
 *    qui sait qu'il n'a pas de mot de passe). Texte adapté :
 *      - mode `change` → « Vous n'avez pas encore de mot de passe ?
 *        [En définir un] » ;
 *      - mode `set` → « Vous avez déjà un mot de passe ? [Le modifier] ».
 *
 * ⚠️ **Pas de navigation** — le composant ne fait AUCUN `router.push`,
 *    AUCUN `useRouter`. La redirection post-succès n'existe pas ici
 *    (l'user reste sur la page pour lire la bannière de succès).
 *
 * ⚠️ **Design `rounded-md`** — CTA et inputs sont `rounded-md`
 *    (cohérent avec les forms auth `verify-reset-code-form.tsx`,
 *    `reset-password-form.tsx`, `forgot-password-form.tsx`).
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `framer-motion` (`AnimatePresence` pour l'exit de `<FormError>`)
 *   - `@/components/form/password-input` (`PasswordInput`,
 *     `PASSWORD_RULES`)
 *   - `@/components/form/form-field` (`FormField`)
 *   - `@/components/form/form-error` (`FormError`)
 *   - `@/components/form/form-actions` (`FormActions`)
 *   - `@hugeicons/core-free-icons` (`CheckmarkCircle02Icon`,
 *     `InformationCircleIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/auth/flows/change-password-flow.tsx`
 *   - `app/[locale]/(app)/me/security/password/page.tsx` (via flow)
 *
 * Migrations d'origine : `0002_identity` (users.password_hash),
 *   `0019_channels_security` (sessions revocation).
 */

'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { AnimatePresence } from 'framer-motion';
import { CheckmarkCircle02Icon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { FormActions } from '@/components/form/form-actions';
import { FormError, type FormErrorValue } from '@/components/form/form-error';
import { FormField } from '@/components/form/form-field';
import { PASSWORD_RULES, PasswordInput } from '@/components/form/password-input';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Mode du formulaire — détermine les champs affichés et le label du CTA.
 *
 *   - `'change'` — compte avec mot de passe (3 champs, incluant
 *     `currentPassword`) ;
 *   - `'set'` — compte OAuth-only (2 champs, `currentPassword` masqué).
 */
export type ChangePasswordMode = 'change' | 'set';

/**
 * Valeurs remontées par `onSubmit` au flow.
 *
 * ⚠️ **`currentPassword` optionnel** — présent uniquement en mode
 *    `'change'`. Le flow le transmet (ou non) tel quel à
 *    `useChangePassword.mutate()` — le backend `PasswordService`
 *    distingue SET (`currentPassword` omis) et CHANGE
 *    (`currentPassword` requis).
 *
 * ⚠️ **`confirmPassword` NON transmis** — pure validation UI (mismatch
 *    bloqué au `canSubmit`). Le backend n'en a pas besoin.
 */
export interface ChangePasswordFormValues {
  /** Mot de passe actuel — `undefined` en mode `'set'`. */
  currentPassword?: string;
  /** Nouveau mot de passe (respecte les 5 règles GUC). */
  newPassword: string;
}

/**
 * Payload de la bannière succès — issu de `useChangePassword.onSuccess`.
 *
 * ⚠️ **`wasFirstPassword`** — `true` = le user n'avait PAS de mot de
 *    passe (mode `'set'` effectif). Message plus fort (« toutes vos
 *    sessions »).
 *
 * ⚠️ **`sessionsRevoked`** — nombre d'AUTRES sessions révoquées (pas
 *    la courante — préservée par le backend). Utilisé pour afficher
 *    « X session(s) déconnectée(s) » avec pluriel ICU.
 */
export interface ChangePasswordFormSuccess {
  /** `true` = c'était le PREMIER mot de passe (compte OAuth-only). */
  wasFirstPassword: boolean;
  /** Nombre de sessions autres que la courante révoquées. */
  sessionsRevoked: number;
}

/**
 * Props du `<ChangePasswordForm>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — le form est piloté
 *    par le flow qui gère l'état (mode, error, info, success,
 *    isPending). Chaque prop doit être auto-documentée.
 */
export interface ChangePasswordFormProps {
  /**
   * Mode courant — pilote le nombre de champs et le label du CTA.
   * Géré par le flow (`change-password-flow.tsx`) qui peut basculer
   * via `onSwitchMode` ou auto-détection sur erreur.
   */
  mode: ChangePasswordMode;

  /**
   * Callback de soumission — reçoit `{ currentPassword?, newPassword }`.
   * Le flow traduit en body `ChangePasswordRequest` pour
   * `useChangePassword.mutate()`.
   *
   * ⚠️ **Pas de `resetToken` / `email` / `phone`** — endpoint
   *    authentifié (`PATCH /v1/me/password`), l'user est identifié
   *    par le cookie `guc_session`.
   */
  onSubmit: (values: ChangePasswordFormValues) => void;

  /**
   * `true` pendant la mutation (`useChangePassword.isPending`) —
   * désactive tous les inputs et le CTA. Le bouton CTA affiche un
   * spinner (`Loading03Icon` géré par `FormActions`).
   */
  isPending?: boolean;

  /**
   * Message d'erreur backend (clé i18n `auth.errors.*` OU message
   * brut). `null` = pas d'erreur, la bannière rouge est masquée
   * (avec animation exit via `<AnimatePresence>`).
   *
   * ⚠️ **Cas typiques relayés par le flow** :
   *      - `auth.invalid_credentials` — mauvais mot de passe actuel
   *        (mode `'change'`) ;
   *      - `auth.password_weak` — politique backend non respectée
   *        (`err.problem.detail` contient la liste des règles non
   *        satisfaites) ;
   *      - `auth.password_change_invalid` / `auth.password_change_required`
   *        — **NORMALEMENT absorbés par le flow** qui bascule le
   *        mode + affiche une bannière info au lieu d'une erreur ;
   *      - `5xx` / network — « Service indisponible, réessayez ».
   */
  error?: FormErrorValue;

  /** Callback qui efface l'erreur affichée. */
  onDismiss?: () => void;

  /**
   * Message d'information (bannière bleu ciel) — affiché après
   * auto-détection du mode par le flow. Cas d'usage :
   *      - compte OAuth-only détecté → « Ce compte n'a pas encore de
   *        mot de passe… » ;
   *      - compte avec password détecté (mode `'set'` erroné) → « Ce
   *        compte a déjà un mot de passe… ».
   *
   * ⚠️ **Distinct de `error`** — info = clarification (bleu), error
   *    = échec (rouge). Les deux peuvent coexister visuellement mais
   *    le flow ne les affiche jamais simultanément.
   */
  info?: string | null;

  /**
   * Résultat de la dernière mutation réussie — bannière verte.
   * `null` = pas de succès récent, la bannière est masquée.
   *
   * ⚠️ **Persistante** — reste affichée jusqu'à ce que l'user
   *    retente un submit (le flow reset `success` avant chaque
   *    `mutate`). Le message utilise `wasFirstPassword` + `sessionsRevoked`.
   */
  success?: ChangePasswordFormSuccess | null;

  /**
   * Callback de bascule manuelle de mode. Si fourni, un lien texte
   * apparaît sous le CTA :
   *      - mode `'change'` → « Vous n'avez pas encore de mot de
   *        passe ? [En définir un] » ;
   *      - mode `'set'` → « Vous avez déjà un mot de passe ?
   *        [Le modifier] ».
   *
   * ⚠️ **Optionnel** — si absent, aucun lien (utilisateur doit
   *    compter sur l'auto-détection). Recommandé de le fournir
   *    pour les utilisateurs qui connaissent leur état.
   */
  onSwitchMode?: () => void;

  /**
   * Classe CSS additionnelle sur le `<form>`. Utile pour ajuster le
   * spacing ou override le `gap-6` par défaut.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formulaire de changement / définition de mot de passe — 2 ou 3 champs
 * + CTA + bannières contextuelles.
 *
 * @example Mode change (compte avec password)
 *   ```tsx
 *   <ChangePasswordForm
 *     mode="change"
 *     onSubmit={({ currentPassword, newPassword }) =>
 *       change.mutate({ currentPassword, newPassword })}
 *     isPending={change.isPending}
 *     error={error}
 *     success={success}
 *     onSwitchMode={() => setMode('set')}
 *   />
 *   ```
 *
 * @example Mode set (compte OAuth-only)
 *   ```tsx
 *   <ChangePasswordForm
 *     mode="set"
 *     onSubmit={({ newPassword }) => change.mutate({ newPassword })}
 *     isPending={change.isPending}
 *     error={error}
 *     success={success}
 *     onSwitchMode={() => setMode('change')}
 *   />
 *   ```
 */
export function ChangePasswordForm({
  mode,
  onSubmit,
  isPending = false,
  error,
  onDismiss,
  info,
  success,
  onSwitchMode,
  className,
}: ChangePasswordFormProps) {
  const t = useTranslations('auth.changePassword');

  // ── State local — contrôlé ────────────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // ── Validations dérivées (pas de state — calcul à chaque render) ──
  const passwordScore = PASSWORD_RULES.filter((rule) => rule.test(newPassword)).length;
  const passwordValid = passwordScore === PASSWORD_RULES.length;

  const passwordMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  const currentPasswordValid = mode === 'set' || currentPassword.length > 0;

  const canSubmit =
    passwordValid &&
    confirmPassword.length > 0 &&
    !passwordMismatch &&
    currentPasswordValid &&
    !isPending;

  // ── Handlers ─────────────────────────────────────────────────────
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      ...(mode === 'change' ? { currentPassword } : {}),
      newPassword,
    });
  };

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-6', className)} noValidate>
      {/* ══════════════════════════════════════════════════════════════
       *  BANNIÈRE ERREUR — wrappée dans <AnimatePresence> pour l'exit
       * ══════════════════════════════════════════════════════════════ */}
      <AnimatePresence initial={false}>
        {error && <FormError error={error} onDismiss={onDismiss} />}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════════════════
       *  BANNIÈRE SUCCÈS — verte, persistante
       * ══════════════════════════════════════════════════════════════ */}
      {success && (
        <div
          role="status"
          className="shadow-xs flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-emerald-700"
        >
          <HugeiconsIcon
            icon={CheckmarkCircle02Icon}
            className="mt-0.5 size-4 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <p className="text-sm font-medium">
            {success.wasFirstPassword
              ? t('success.firstPassword')
              : t('success.changed', { count: success.sessionsRevoked })}
          </p>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
       *  BANNIÈRE INFO — bleu ciel, après auto-switch de mode
       * ══════════════════════════════════════════════════════════════ */}
      {info && !success && !error && (
        <div
          role="status"
          className="shadow-xs flex items-start gap-3 rounded-md border border-sky-200 bg-sky-50 px-3 py-2.5 text-sky-700"
        >
          <HugeiconsIcon
            icon={InformationCircleIcon}
            className="mt-0.5 size-4 shrink-0 text-sky-600"
            aria-hidden="true"
          />
          <p className="text-sm">{info}</p>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
       *  MOT DE PASSE ACTUEL — mode 'change' uniquement
       * ══════════════════════════════════════════════════════════════ */}
      {mode === 'change' && (
        <FormField id="change-current-password" label={t('currentPassword.label')} required>
          <PasswordInput
            id="change-current-password"
            value={currentPassword}
            onChange={setCurrentPassword}
            autoComplete="current-password"
            placeholder={t('currentPassword.placeholder')}
            disabled={isPending}
          />
        </FormField>
      )}

      {/* ══════════════════════════════════════════════════════════════
       *  NOUVEAU MOT DE PASSE — force + checklist
       * ══════════════════════════════════════════════════════════════ */}
      <FormField id="change-new-password" label={t('newPassword.label')} required>
        <PasswordInput
          id="change-new-password"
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
      <FormField id="change-confirm-password" label={t('confirmPassword.label')} required>
        <PasswordInput
          id="change-confirm-password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          placeholder={t('confirmPassword.placeholder')}
          disabled={isPending}
          error={passwordMismatch ? t('confirmPassword.mismatch') : undefined}
        />
      </FormField>

      {/* ══════════════════════════════════════════════════════════════
       *  ACTIONS — CTA rounded-md + lien de bascule de mode
       * ══════════════════════════════════════════════════════════════ */}
      <FormActions
        submitLabel={mode === 'change' ? t('submit.change') : t('submit.set')}
        pendingLabel={t('submitting')}
        isPending={isPending}
        disabled={!canSubmit}
        fullWidth
        submitIcon={CheckmarkCircle02Icon}
        submitClassName="h-12 rounded-md text-base font-medium shadow-sm transition-shadow hover:shadow-md"
      >
        {onSwitchMode && (
          <p className="text-muted-foreground text-center text-sm">
            {mode === 'change' ? t('modeSwitch.toSet') : t('modeSwitch.toChange')}{' '}
            <button
              type="button"
              onClick={onSwitchMode}
              disabled={isPending}
              className="text-primary font-medium underline-offset-4 transition-colors hover:underline disabled:cursor-not-allowed"
            >
              {mode === 'change' ? t('modeSwitch.toSetAction') : t('modeSwitch.toChangeAction')}
            </button>
          </p>
        )}
      </FormActions>

      {/* ══════════════════════════════════════════════════════════════
       *  FOOTNOTE SÉCURITÉ
       * ══════════════════════════════════════════════════════════════ */}
      <p className="text-muted-foreground/70 text-center text-xs">{t('securityNotice')}</p>
    </form>
  );
}

ChangePasswordForm.displayName = 'ChangePasswordForm';
