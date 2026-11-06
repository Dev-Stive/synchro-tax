/**
 * Rôle : **Error boundary locale** — capture les erreurs de rendu des
 * enfants de `[locale]` (Server Components, Client Components, Server
 * Actions). Rendu par Next.js App Router sur throw non-catché.
 *
 * **Design pro — inspiré de la page d'erreur interne Next.js** :
 *
 *   1. **Icône XL rouge** — `size-20` (80px) dans un cercle
 *      `bg-destructive/10` + bordure `destructive/20`. Signal
 *      visuel immédiat du ton « erreur ».
 *   2. **Titre + description** — message générique en prod,
 *      message + hint en dev.
 *   3. **Panneau détails** :
 *      - **Dev** : `<details>` collapsible avec `error.message` +
 *        `error.stack` + `<CopyButton>` (copie signature complète).
 *      - **Prod** : bloc compact avec `error.digest` (opaque, safe)
 *        + `<CopyButton>` (copie digest seul pour support).
 *   4. **Trois CTAs** — « Réessayer » (primary, `reset()`) +
 *      « Accueil » (outline) + « Support » (ghost).
 *   5. **Footer compact**.
 *
 * **Animations framer-motion** :
 *   - Icône : `scale-in` spring rouge.
 *   - Texte + panneau + CTAs : stagger 80 ms.
 *   - Respecte `prefers-reduced-motion` (`useReducedMotion`).
 *
 * ⚠️ **`'use client'` OBLIGATOIRE** — Next.js exige que les error
 *    boundaries soient Client Components. Pas de contournement.
 *
 * ⚠️ **Logging — PII safety** :
 *      - **Dev** : `console.error(error)` complet — message + stack
 *        pour debug immédiat.
 *      - **Prod** : `console.error('digest=', error.digest)` SEUL —
 *        le `error.message` peut contenir de la PII (emails, noms,
 *        IDs) → jamais loggé en prod. Le `digest` est un hash opaque
 *        Next.js qui relie le log SERVEUR au ticket support (via
 *        `vercel logs` ou équivalent).
 *
 * ⚠️ **`<CopyButton>` — 2 modes** :
 *      - **Dev** : copie `Message + Stack + Digest` (support technique
 *        peut débugger).
 *      - **Prod** : copie UNIQUEMENT le `digest` (pas de PII leak
 *        dans le presse-papier, mais permet de référencer l'incident).
 *
 * ⚠️ **`<details>` — collapse natif** — pas besoin de state React
 *    pour ouvrir/fermer. Le navigateur gère l'interaction. A11y
 *    native (`<summary>` focusable, clavier OK).
 *
 * ⚠️ **`reset()` — retry sans rechargement** — `reset()` re-render
 *    le segment en conservant le state parent. Si l'erreur était
 *    transitoire (réseau, DB down), le retry peut réussir. Si c'est
 *    un bug, l'utilisateur retombe sur `error.tsx`. Pas de boucle
 *    infinie — Next.js force un rechargement complet après plusieurs
 *    erreurs successives.
 *
 * ⚠️ **Pas de `useAuth()`** — délibéré. Si l'erreur vient du mount
 *    d'`AuthProvider` (ex. `/v1/me` 500), appeler `useAuth()` ici
 *    propagerait une seconde erreur → boucle jusqu'au `global-error`.
 *    `CompactFooter` évite cette dépendance.
 *
 * Dépend de :
 *   - `framer-motion` (`motion`, `useReducedMotion`)
 *   - `next` (`process.env.NODE_ENV`)
 *   - `react` (`useEffect`)
 *   - `@hugeicons/react` + `@hugeicons/core-free-icons`
 *     (`Alert02Icon`, `RefreshIcon`, `Home01Icon`, `LifeBuoyIcon`,
 *     `ArrowDown01Icon`)
 *   - `@/components/common/copy-button` (`CopyButton`)
 *   - `@/components/layout/compact-footer` (`CompactFooter`)
 *   - `@/i18n/navigation` (`Link`)
 *
 * Utilisé par : Next.js automatiquement (App Router `error.tsx`).
 *
 * Migrations d'origine : aucune (composant UI pur).
 */

'use client';

import { useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Alert02Icon,
  ArrowDown01Icon,
  Home01Icon,
  LifeBuoy,
  RefreshIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { CopyButton } from '@/components/common/copy-button';
import { CompactFooter } from '@/components/layout/compact-footer';
import { Link } from '@/i18n/navigation';

// ════════════════════════════════════════════════════════════════════════════
// ANIMATION VARIANTS
// ════════════════════════════════════════════════════════════════════════════

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: 'easeOut' as const },
  },
};

const iconVariants = {
  hidden: { scale: 0.85, opacity: 0 },
  visible: {
    scale: 1,
    opacity: 1,
    transition: { type: 'spring' as const, stiffness: 200, damping: 18 },
  },
};

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props fournies par Next.js au boundary `error.tsx`.
 */
export interface LocaleErrorProps {
  /** Erreur capturée (`Error` enrichi par Next.js avec `digest`). */
  error: Error & { digest?: string };
  /** Re-render le segment (retry sans rechargement complet). */
  reset: () => void;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Error boundary locale — icône XL rouge + détails (dev) + 3 CTAs +
 * footer compact.
 */
export default function LocaleError({ error, reset }: LocaleErrorProps) {
  const shouldReduceMotion = useReducedMotion();
  const initial = shouldReduceMotion ? false : 'hidden';
  const isDev = process.env.NODE_ENV !== 'production';

  // ── Logging — PII-safe en prod ────────────────────────────────────
  //
  // ⚠️ **`error.message` peut contenir de la PII** (emails, IDs, noms
  //    d'org). En prod, on ne logue QUE le `digest` (hash opaque
  //    Next.js) qui permet de retrouver le log complet côté serveur
  //    sans exposer la donnée client.
  useEffect(() => {
    if (isDev) {
      console.error('[guc:ui] locale error:', error);
    } else {
      console.error('[guc:ui] locale error digest=', error.digest);
    }
  }, [error, isDev]);

  // ── Signature de copie (différente dev/prod) ──────────────────────
  //
  // ⚠️ **Dev** : message + stack + digest → support technique peut
  //    débugger immédiatement.
  // ⚠️ **Prod** : digest SEUL → permet de référencer l'incident sans
  //    copier de PII dans le presse-papier.
  const copySignature = isDev
    ? [
        `Message: ${error.message}`,
        error.digest ? `Digest: ${error.digest}` : null,
        `Date: ${new Date().toISOString()}`,
        error.stack ? `\nStack:\n${error.stack}` : null,
      ]
        .filter(Boolean)
        .join('\n')
    : (error.digest ?? 'unknown-error');

  return (
    <div className="bg-background flex min-h-svh flex-col">
      {/* ══════════════════════════════════════════════════════════════
       *  MAIN — contenu d'erreur animé
       * ══════════════════════════════════════════════════════════════ */}
      <main
        aria-labelledby="error-title"
        className="flex flex-1 items-center justify-center px-4 py-16 sm:py-24"
      >
        <motion.div
          initial={initial}
          animate="visible"
          variants={containerVariants}
          className="w-full max-w-lg space-y-8 text-center"
        >
          {/* ── Icône XL rouge ───────────────────────────────────── */}
          <motion.div variants={iconVariants} className="flex justify-center">
            <div className="bg-destructive/10 border-destructive/20 flex size-20 items-center justify-center rounded-2xl border shadow-sm">
              <HugeiconsIcon
                icon={Alert02Icon}
                className="text-destructive size-10"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </div>
          </motion.div>

          {/* ── Titre + description ──────────────────────────────── */}
          <motion.div variants={itemVariants} className="space-y-3">
            <h1
              id="error-title"
              role="alert"
              className="text-foreground text-2xl font-semibold tracking-tight"
            >
              Une erreur est survenue
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {isDev
                ? "L'erreur ci-dessous est affichée uniquement en mode développement."
                : "L'incident a été enregistré. Réessayez ou contactez le support si le problème persiste."}
            </p>
          </motion.div>

          {/* ── Panneau détails — dev (full) ou prod (digest) ────── */}
          <motion.div variants={itemVariants} className="w-full">
            {isDev ? (
              // DEV : details collapsible avec message + stack + copy
              <details className="border-border bg-muted/30 group w-full rounded-md border text-left">
                <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-medium transition-colors">
                  <span className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      className="size-4 transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                    Détails techniques (dev uniquement)
                  </span>
                  {error.digest && (
                    <code className="text-muted-foreground/70 font-mono text-xs">
                      {error.digest}
                    </code>
                  )}
                </summary>
                <div className="border-border space-y-3 border-t px-4 py-3">
                  <div>
                    <p className="text-muted-foreground mb-1 text-xs font-semibold uppercase tracking-wide">
                      Message
                    </p>
                    <pre className="text-destructive overflow-x-auto whitespace-pre-wrap font-mono text-xs">
                      {error.message}
                    </pre>
                  </div>
                  {error.stack && (
                    <div>
                      <p className="text-muted-foreground mb-1 text-xs font-semibold uppercase tracking-wide">
                        Stack trace
                      </p>
                      <pre className="text-muted-foreground bg-background/50 max-h-48 overflow-auto whitespace-pre-wrap rounded-sm p-2 font-mono text-[11px]">
                        {error.stack}
                      </pre>
                    </div>
                  )}
                  <div className="flex justify-end">
                    <CopyButton
                      value={copySignature}
                      variant="outline"
                      size="sm"
                      label="Copier pour support"
                    />
                  </div>
                </div>
              </details>
            ) : (
              // PROD : bloc compact avec digest + copy
              error.digest && (
                <div className="border-border bg-muted/30 flex items-center justify-between gap-3 rounded-md border px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground text-xs">Référence&nbsp;:</span>
                    <code className="text-foreground font-mono text-xs">{error.digest}</code>
                  </div>
                  <CopyButton value={copySignature} variant="ghost" size="icon-sm" />
                </div>
              )
            )}
          </motion.div>

          {/* ── Trois CTAs ───────────────────────────────────────── */}
          <motion.div
            variants={itemVariants}
            className="flex flex-col gap-2 sm:flex-row sm:justify-center"
          >
            <button
              type="button"
              onClick={reset}
              className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring/20 focus-visible:border-ring inline-flex h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-medium shadow-sm transition-all hover:shadow-md focus-visible:outline-none focus-visible:ring-2"
            >
              <HugeiconsIcon
                icon={RefreshIcon}
                className="size-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              Réessayer
            </button>
            <Link
              href="/"
              className="border-border bg-background hover:bg-muted/50 focus-visible:ring-ring/20 focus-visible:border-ring inline-flex h-11 items-center justify-center gap-2 rounded-md border px-5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
            >
              <HugeiconsIcon
                icon={Home01Icon}
                className="size-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              Accueil
            </Link>
            <Link
              href="/support"
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/20 inline-flex h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
            >
              <HugeiconsIcon
                icon={LifeBuoy}
                className="size-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              Support
            </Link>
          </motion.div>
        </motion.div>
      </main>

      {/* ══════════════════════════════════════════════════════════════
       *  FOOTER COMPACT
       * ══════════════════════════════════════════════════════════════ */}
      <CompactFooter />
    </div>
  );
}
