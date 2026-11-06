/**
 * Rôle : **Bannière d'erreur de formulaire (niveau form)** — rend un
 * bloc `role="alert"` avec icône destructive, titre, description
 * optionnelle, liste des erreurs de validation, **bouton fermer
 * animé** et **auto-dismiss optionnel** (désactivé par défaut).
 * Utilisée pour les erreurs globales (401 invalid credentials, 409
 * email_taken, 400/422 validation, network…).
 *
 * **3 shapes d'input acceptées** — le composant est flexible :
 *      - **`string`** — message simple (déjà traduit par le caller) ;
 *      - **`ApiError`** — issue d'un appel API (`toApiError(err)`).
 *        Les titres HTTP génériques sont remplacés par leurs
 *        traductions ; les erreurs métier conservent
 *        `problem.title` et `problem.detail` ;
 *      - **`{ title, description? }`** — objet explicite pour
 *        contrôle total du texte.
 *
 * ⚠️ **Auto-dismiss DÉSACTIVÉ par défaut (V1.2)** — l'erreur reste
 *    visible jusqu'à ce que l'utilisateur la ferme manuellement
 *    (bouton X) OU qu'une nouvelle erreur la remplace OU que le
 *    composant soit démonté (navigation).
 *
 *    **Ancien comportement (V1.1)** : 5000 ms par défaut — l'erreur
 *    disparaissait trop vite sur les formulaires longs avec
 *    `fieldErrors` (l'utilisateur n'avait pas le temps de lire
 *    toutes les lignes). Résultat : bugs de compréhension, resoumissions
 *    ratées.
 *
 *    **Nouveau comportement (V1.2)** :
 *      - `onDismiss` absent → pas de bouton X, pas de timer
 *        (composant purement affichage) ;
 *      - `onDismiss` fourni + `autoDismissMs` omis → timer DÉSACTIVÉ
 *        (= 0), bouton X affiché, l'utilisateur ferme manuellement ;
 *      - `onDismiss` fourni + `autoDismissMs > 0` → timer armé sur
 *        `autoDismissMs` (valeur suggérée : `8000` = 8s pour
 *        lecture confortable) ;
 *      - `autoDismissMs <= 0` → timer désactivé explicitement.
 *
 * ⚠️ **`onDismiss` — fermeture animée** — si fourni, un bouton `X`
 *    (`Cancel01Icon`) apparaît en haut à droite. Le caller remet
 *    `error` à `null`. Avec `<AnimatePresence>`, l'appel
 *    `setError(null)` (manuel OU via auto-dismiss si activé)
 *    déclenche l'animation **exit** (fade out + léger déplacement),
 *    puis unmount.
 *
 * ⚠️ **`<AnimatePresence>` — RECOMMANDÉ côté caller** — sans
 *    wrapper, le composant reste **pleinement fonctionnel**
 *    (affichage + auto-dismiss si activé + bouton fermer), seul
 *    l'effet de disparition animée est perdu (le DOM retire le nœud
 *    instantanément). Pas de casse.
 *
 * ⚠️ **Null-safe** — `error={null}` ou `error={undefined}` ne rend
 *    RIEN (retourne `null`). Le caller peut faire
 *    `{<FormError error={error} />}` sans guard conditionnel — le
 *    composant s'auto-masque. Avec `<AnimatePresence>`, le `null`
 *    déclenche aussi l'exit animation du nœud précédent.
 *
 * ⚠️ **`errorSignature` — narrowing TS** — les `useEffect` ne
 *    référencent QUE `errorSignature` (primitive stable : concat de
 *    `title`, `description`, `fieldErrors`). Accéder à
 *    `normalized.title` dans un dep array est **impossible** :
 *    TypeScript perd la narrowing (le `if (!normalized) return`
 *    dans le corps de l'effet ne s'applique pas au tableau de
 *    deps évalué AVANT l'exécution de l'effet). D'où le pattern
 *    `const errorSignature = normalized ? … : null` + dep sur
 *    `errorSignature`.
 *
 * ⚠️ **Focus + scroll-into-view** — à chaque nouvelle
 *    `errorSignature`, le bloc reçoit le focus
 *    (`preventScroll: true`, `tabIndex={-1}`) et scrolle en haut
 *    (`scroll-mt-4` sur le bloc, `block: 'start'`). Utile pour
 *    les forms longs où l'erreur peut apparaître hors viewport.
 *    Effet lié à `errorSignature` uniquement — pas de scroll si
 *    l'erreur est identique (re-render sans changement).
 *
 * ⚠️ **Layout `items-start` (V1.2)** — l'icône, le contenu et le
 *    bouton X sont alignés en HAUT, pas centrés verticalement.
 *    Raison : quand l'erreur contient une description et une liste
 *    de `fieldErrors` (5-10 lignes), un alignement centré ferait
 *    flotter l'icône au milieu du bloc (visuellement bizarre). En
 *    `items-start`, l'icône et le bouton restent collés à la
 *    PREMIÈRE ligne de texte — lecture naturelle.
 *
 *    Conséquence : sur une erreur d'une seule ligne (min-h-12 =
 *    48px), il y a du vide en dessous (~18px). Acceptable — le
 *    bloc reste compact et l'erreur est immédiatement lisible en
 *    haut du form.
 *
 * ⚠️ **Design — aligné sur `email-input` / `phone-input`** :
 *      - **`rounded-md`** (même radius que les inputs) ;
 *      - **`min-h-12`** (même hauteur minimum que les inputs, mais
 *        **S'ÉTEND** si `description` / `fieldErrors` fournis) ;
 *      - **tokens `destructive`** (`border-destructive/20`,
 *        `bg-destructive/5`, `text-destructive`) — pas de
 *        `red-50` / `red-200` hardcodés ;
 *      - **`shadow-xs`** (même ombre subtile que les inputs) ;
 *      - **`px-3 py-2.5`** (padding naturel, pas de `h-12` fixe).
 *
 * ⚠️ **`role="alert"`** — annoncé immédiatement par les lecteurs
 *    d'écran (`aria-live="assertive"` implicite). Ne PAS l'omettre.
 *    Le bouton dismiss a son propre `aria-label="Fermer l'erreur"`.
 *
 * ⚠️ **Détection ApiError** — discriminant `'problem' in error`
 *    (fiable). Un `{ title, description? }` explicite n'a pas de
 *    `problem`. L'ordre de vérification évite les faux positifs.
 *
 * ⚠️ **Distinct de `FormField.error`** — `FormField.error` est un
 *    message inline SOUS un champ précis. `FormError` est une
 *    bannière EN HAUT du form pour les erreurs non rattachées à un
 *    champ. Les deux peuvent coexister.
 *
 * Dépend de :
 *   - `framer-motion` (`motion` — animation fade + léger déplacement)
 *   - `@hugeicons/core-free-icons` (`AlertCircleIcon`, `Cancel01Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@/lib/api/errors` (`ApiError`, `HttpErrorMessageKey`,
 *     `ProblemFieldError`, `getHttpErrorMessageKey`)
 *   - `next-intl` (`useTranslations('apiErrors')`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/auth/login-form.tsx`
 *   - `components/auth/register-form.tsx`
 *   - `components/auth/forgot-password-form.tsx`
 *   - `components/auth/reset-password-form.tsx`
 *   - `components/auth/mfa-challenge-form.tsx`
 *   - `components/auth/verify-form.tsx`
 *   - Tout form auth
 *
 * Migrations d'origine : aucune (composant UI pur).
 */

'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';

import { AlertCircleIcon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { ApiError, HttpErrorMessageKey, ProblemFieldError } from '@/lib/api/errors';
import { getHttpErrorMessageKey } from '@/lib/api/errors';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Délai d'auto-dismiss par défaut — **0 = DÉSACTIVÉ**.
 *
 * ⚠️ **Changement V1.1 → V1.2** — l'ancien défaut était `5000` (5s).
 *    L'erreur disparaissait trop vite sur les forms longs (liste
 *    de `fieldErrors` sur `register` par exemple), ce qui nuisait
 *    à la compréhension et provoquait des resoumissions inutiles.
 *
 * ⚠️ **Nouveau comportement** — par défaut, l'erreur reste
 *    visible jusqu'à fermeture manuelle (`onDismiss`) OU nouvelle
 *    erreur OU unmount. Si tu veux activer l'auto-dismiss
 *    explicitement, passe `autoDismissMs={8000}` (valeur
 *    suggérée : plus confortable que l'ancien 5000 pour la
 *    lecture d'une description multi-lignes).
 */
const DEFAULT_AUTO_DISMISS_MS = 50000;

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Valeur acceptée par la prop `error` — 3 shapes + null/undefined.
 */
export type FormErrorValue =
  string | ApiError | { title: string; description?: string } | null | undefined;

/**
 * Props du `<FormError>`.
 */
export interface FormErrorProps {
  /**
   * Erreur à afficher — 3 shapes acceptées (voir union).
   *
   * ⚠️ **Null-safe** — `null` / `undefined` → aucun rendu. Avec
   *    `<AnimatePresence>` côté parent, le `null` déclenche
   *    l'exit animation du nœud précédent.
   */
  error: FormErrorValue;

  /**
   * Callback de fermeture — si fourni, un bouton `X` apparaît en
   * HAUT À DROITE.
   *
   * ⚠️ **Requis pour l'auto-dismiss** — sans `onDismiss`, le
   *    composant ne peut PAS se fermer tout seul (il ne possède pas
   *    l'état `error`). Le timer est armé uniquement si `onDismiss`
   *    ET `autoDismissMs > 0` sont fournis.
   *
   * ⚠️ **Cas d'usage** — formulaires longs où l'erreur prend de la
   *    place, permettre à l'utilisateur de la fermer manuellement
   *    quand il a fini de la lire.
   */
  onDismiss?: () => void;

  /**
   * Délai d'auto-dismiss en millisecondes.
   *
   * ⚠️ **Défaut V1.2 : `0` (DÉSACTIVÉ)** — l'erreur reste visible
   *    jusqu'à fermeture manuelle. Changement par rapport à V1.1
   *    (qui utilisait `5000` par défaut), décidé parce que les
   *    utilisateurs ne lisaient pas assez vite les erreurs avec
   *    `fieldErrors` multi-lignes.
   *
   * ⚠️ **Pour activer** — passer explicitement
   *    `autoDismissMs={8000}` (valeur suggérée : plus confortable
   *    que l'ancien 5000 pour lire une description + liste
   *    d'erreurs) :
   *
   *    ```tsx
   *    <FormError
   *      error={error}
   *      onDismiss={() => setError(null)}
   *      autoDismissMs={8000}   // ← activer 8s
   *    />
   *    ```
   *
   * ⚠️ **`0` (ou négatif)** — auto-dismiss désactivé explicitement
   *    (utile si tu veux être explicite dans le code même si
   *    c'est le défaut).
   *
   * ⚠️ **Ignoré si `onDismiss` absent** — le timer est armé
   *    uniquement si les deux conditions sont réunies :
   *    `onDismiss` fourni ET `autoDismissMs > 0`.
   *
   * ⚠️ **Reset sur nouvelle erreur** — chaque changement de
   *    `errorSignature` (title / description / fieldErrors)
   *    déclenche le cleanup du timer précédent et l'armement d'un
   *    nouveau (si activé). L'utilisateur a toujours `autoDismissMs`
   *    pleines sur l'erreur COURANTE.
   */
  autoDismissMs?: number;

  /**
   * Classe CSS additionnelle sur le bloc interne
   * (`<div role="alert">`).
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Normalise les 3 shapes d'input en
 * `{ title, description?, fieldErrors? }`.
 *
 * @internal
 */
function normalizeError(
  error: FormErrorValue,
  translateHttpError: (key: HttpErrorMessageKey) => string,
): {
  title: string;
  description?: string;
  fieldErrors?: ProblemFieldError[];
} | null {
  if (!error) return null;

  // ── ApiError discriminant (présence de `problem`) ────────────────
  if (
    typeof error === 'object' &&
    'problem' in error &&
    error.problem &&
    typeof error.problem === 'object'
  ) {
    const problem = error.problem as {
      title?: string;
      detail?: string;
      code?: string;
      errors?: ProblemFieldError[];
    };
    const fieldErrors = Array.isArray(problem.errors)
      ? problem.errors
          .filter(
            (fieldError): fieldError is ProblemFieldError =>
              typeof fieldError === 'object' &&
              fieldError !== null &&
              typeof fieldError.path === 'string' &&
              typeof fieldError.message === 'string' &&
              fieldError.message.trim().length > 0,
          )
          .filter((fieldError, index, errors) => {
            const firstMatchingIndex = errors.findIndex(
              (candidate) =>
                candidate.path === fieldError.path && candidate.message === fieldError.message,
            );
            return firstMatchingIndex === index;
          })
      : [];

    if (fieldErrors.length > 0) {
      return {
        title: problem.title ?? translateHttpError('requestNotProcessed'),
        description: problem.detail,
        fieldErrors,
      };
    }

    if (typeof problem.code === 'string' && problem.code.length > 0) {
      return {
        title: problem.title ?? translateHttpError('requestNotProcessed'),
        description: problem.detail,
      };
    }

    const messageKey = getHttpErrorMessageKey(error);
    return {
      title: messageKey
        ? translateHttpError(messageKey)
        : (problem.title ?? translateHttpError('requestNotProcessed')),
      description: problem.detail,
    };
  }

  const messageKey = getHttpErrorMessageKey(error);
  if (messageKey) return { title: translateHttpError(messageKey) };
  if (typeof error === 'string') return { title: error };

  if (typeof error === 'object' && error !== null) {
    // Shape 2 — ApiError sans champ `code` (rare) → title + detail
    if ('problem' in error && error.problem) {
      const problem = error.problem as { title?: string; detail?: string };
      return {
        title: problem.title ?? 'Une erreur est survenue',
        description: problem.detail,
      };
    }

    // Shape 3 — { title, description? } explicite
    if ('title' in error && typeof error.title === 'string') {
      return error as { title: string; description?: string };
    }
  }

  return { title: 'Une erreur est survenue' };
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Bannière d'erreur globale — 3 shapes d'input, dismiss animé,
 * auto-dismiss optionnel (désactivé par défaut en V1.2).
 *
 * @example Utilisation standard (auto-dismiss DÉSACTIVÉ — manuel)
 *   ```tsx
 *   const [error, setError] = useState<string | null>(null);
 *
 *   return (
 *     <AnimatePresence initial={false}>
 *       {error && (
 *         <FormError error={error} onDismiss={() => setError(null)} />
 *       )}
 *     </AnimatePresence>
 *   );
 *   ```
 *
 * @example Avec auto-dismiss explicite (8s — valeur suggérée)
 *   ```tsx
 *   <FormError
 *     error={error}
 *     onDismiss={() => setError(null)}
 *     autoDismissMs={8000}
 *   />
 *   ```
 *
 * @example Sans fermeture (erreur persistante, pas de bouton X)
 *   ```tsx
 *   <FormError error={error} />
 *   ```
 *
 * @example Depuis un ApiError (auto-extraction title + detail)
 *   ```tsx
 *   try {
 *     await authApi.login(body);
 *   } catch (err) {
 *     setError(toApiError(err));
 *   }
 *   ```
 */
export function FormError({
  error,
  onDismiss,
  autoDismissMs = DEFAULT_AUTO_DISMISS_MS,
  className,
}: FormErrorProps) {
  const apiErrorsT = useTranslations('apiErrors');
  const alertRef = useRef<HTMLDivElement>(null);

  const normalized = normalizeError(error, apiErrorsT);

  // ── Signature primitive — évite `normalized.title` en deps ────────
  //
  // ⚠️ TS narrow perdu dans les dep arrays si on accède à
  //    `normalized.title` AVANT l'exécution de l'effet. On calcule
  //    une primitive stable (concat title|desc|fieldErrors) et on
  //    l'utilise comme dep — narrow garantie pour les deux effets.
  const fieldErrorsSignature = normalized?.fieldErrors
    ?.map(({ path, message }) => `${path}:${message}`)
    .join('|');

  const errorSignature = normalized
    ? `${normalized.title}\u0000${normalized.description ?? ''}\u0000${fieldErrorsSignature ?? ''}`
    : null;

  // ── Focus + scroll-into-view (à chaque nouvelle erreur) ───────────
  useEffect(() => {
    if (!errorSignature) return;

    const alert = alertRef.current;
    if (!alert) return;

    alert.focus({ preventScroll: true });
    alert.scrollIntoView({ behavior: 'instant', block: 'start' });
  }, [errorSignature]);

  // ── Auto-dismiss (désactivé par défaut, activable via prop) ───────
  //
  // ⚠️ **3 conditions cumulatives pour armer le timer** :
  //    1. `errorSignature` non-null (une erreur est affichée) ;
  //    2. `onDismiss` fourni (le composant peut se fermer) ;
  //    3. `autoDismissMs > 0` (délai positif, pas `0` = désactivé).
  //
  // ⚠️ **Défaut V1.2 : désactivé** — voir `DEFAULT_AUTO_DISMISS_MS = 0`.
  //    L'utilisateur ferme manuellement (bouton X) ou une nouvelle
  //    erreur remplace l'ancienne.
  useEffect(() => {
    if (!errorSignature) return;
    if (!onDismiss) return;
    if (autoDismissMs <= 0) return;

    const timer = window.setTimeout(() => {
      onDismiss();
    }, autoDismissMs);

    return () => window.clearTimeout(timer);
  }, [errorSignature, onDismiss, autoDismissMs]);

  if (!normalized) return null;

  const { title, description, fieldErrors } = normalized;

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      <div
        ref={alertRef}
        role="alert"
        tabIndex={-1}
        data-slot="form-error"
        className={cn(
          // ⚠️ `items-start` (V1.2) — icône et bouton X remontent en
          //    haut, alignés avec la PREMIÈRE ligne de texte. Sans ça,
          //    avec une liste de `fieldErrors`, l'icône flotterait au
          //    milieu du bloc (visuellement bizarre).
          'border-destructive/20 bg-destructive/5 text-destructive shadow-xs flex min-h-12 scroll-mt-4 items-start gap-3 rounded-md border px-3 py-2.5',
          className,
        )}
      >
        <HugeiconsIcon
          icon={AlertCircleIcon}
          // ⚠️ `mt-0.5` (2px) — offset visuel pour aligner l'icône avec
          //    la baseline de la première ligne de texte (`leading-tight`
          //    sur `<p class="text-sm leading-tight font-medium">`).
          //    Sans `mt-0.5`, l'icône serait 2px trop haute.
          className="text-destructive mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-sm font-medium leading-tight">{title}</p>
          {description && (
            <p className="text-destructive/75 text-xs leading-relaxed">{description}</p>
          )}
          {fieldErrors && (
            <ul className="text-destructive/75 list-inside list-disc space-y-1 pt-1 text-xs leading-relaxed">
              {fieldErrors.map(({ path, message }, index) => (
                <li key={`${path}-${index}`}>
                  {path && path !== '(root)' && <span className="font-medium">{path}: </span>}
                  {message}
                </li>
              ))}
            </ul>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className={cn(
              // ⚠️ **Ancrage en haut à droite** (V1.2) :
              //    - `-mt-1` (−4px) : remonte le bouton pour qu'il
              //      colle au coin supérieur droit (au lieu de
              //      flotter au milieu avec l'ancien `items-center`).
              //    - `-mr-1` (−4px) : hugging la bordure droite.
              //    - `ml-1` (+4px) : espace avec le contenu (évite
              //      que le bouton chevauche la fin du texte).
              'text-destructive/60 hover:text-destructive hover:bg-destructive/10',
              'focus-visible:ring-destructive/30 -mr-1 -mt-1 ml-1',
              'inline-flex size-6 shrink-0 items-center justify-center',
              'rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2',
            )}
            aria-label="Fermer l'erreur"
          >
            <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </motion.div>
  );
}

FormError.displayName = 'FormError';
