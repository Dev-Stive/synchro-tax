/**
 * Rôle : **Contenu client de la 404 globale** — rendu par
 * `app/global-not-found.tsx` (Server shell). Reproduit à l'identique
 * le design de `app/[locale]/not-found.tsx` (icône XL, code 404,
 * titre, description, 2 CTAs) MAIS **sans `NextIntlClientProvider`** :
 * les strings sont hardcodées FR/EN, sélectionnées via la prop `lang`.
 *
 * **Parité visuelle avec `[locale]/not-found.tsx`** :
 *   - Icône XL dans un carré `size-20 rounded-2xl border shadow-sm` ;
 *   - Code 404 en `text-6xl font-mono text-primary` ;
 *   - Titre `text-2xl font-semibold` + `role="alert"` ;
 *   - Description `text-sm text-muted-foreground` ;
 *   - 2 CTAs (`rounded-md h-11 px-5`) — « Retour à l'accueil »
 *     (primary) + « Contacter le support » (outline) ;
 *   - **Motion framer-motion** : stagger 80ms, scale-in spring,
 *     fade + slide up ;
 *   - **`useReducedMotion()`** — désactive les animations si l'OS
 *     demande `reduce`.
 *
 * **Différences assumées avec `[locale]/not-found.tsx`** :
 *   1. **`<a>` au lieu de `<Link>`** — pas de contexte locale pour
 *      `@/i18n/navigation`. Les href sont hardcodés `/${lang}/...`
 *      (lang fourni par le parent).
 *   2. **Pas de `<CompactFooter />`** — `CompactFooter` appelle
 *      `useTranslations` qui throw sans `NextIntlClientProvider`.
 *      Un mini-footer inline hardcodé le remplace (parité visuelle
 *      suffisante).
 *   3. **Strings hardcodées FR/EN** — pas d'i18n dynamique.
 *
 * ⚠️ **`'use client'` obligatoire** — framer-motion (`motion`,
 *    `useReducedMotion`) est client-only. Le composant est délégué
 *    par le Server shell `global-not-found.tsx`.
 *
 * ⚠️ **Le composant remplit `<html>` body** — il utilise
 *    `min-h-svh flex-col`, cohérent avec le layout de
 *    `[locale]/not-found.tsx`.
 *
 * Dépend de :
 *   - `framer-motion` (`motion`, `useReducedMotion`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@hugeicons/core-free-icons` (`FileNotFoundIcon`,
 *     `Home01Icon`, `LifeBuoyIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `app/global-not-found.tsx`
 *
 * Migrations d'origine : aucune (composant UI pur).
 */

'use client';

import { motion, useReducedMotion } from 'framer-motion';
import {
  CustomerSupportFreeIcons,
  FileNotFoundIcon,
  Home01Icon,
  LifeBuoy,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<GlobalNotFoundContent>`.
 */
export interface GlobalNotFoundContentProps {
  /**
   * Locale détectée par le Server parent (`detectLocale()`).
   * Utilisée pour :
   *   - choisir les strings (`FR` vs `EN`) ;
   *   - construire les `href` (`/${lang}`, `/${lang}/support`).
   */
  lang: 'fr' | 'en';
}

// ════════════════════════════════════════════════════════════════════════════
// STRINGS (hardcodées — pas d'i18n disponible)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Strings par langue — pas de `useTranslations` (pas de
 * `NextIntlClientProvider` dans ce scope).
 *
 * ⚠️ **Source de vérité** — si tu changes les clés i18n dans
 * `messages/fr.json` / `messages/en.json`, mets à jour ICI aussi pour
 * garder la parité visuelle.
 */
const STRINGS: Record<
  'fr' | 'en',
  {
    title: string;
    description: string;
    home: string;
    support: string;
    copyright: string;
    footerSupport: string;
  }
> = {
  fr: {
    title: 'Page introuvable',
    description:
      "La page que vous cherchez n'existe pas, a été déplacée, ou vous n'avez pas les droits pour y accéder.",
    home: "Retour à l'accueil",
    support: 'Contacter le support',
    copyright: `© ${new Date().getFullYear()} GUC`,
    footerSupport: 'Support',
  },
  en: {
    title: 'Page not found',
    description:
      "The page you are looking for doesn't exist, has been moved, or you don't have permission to access it.",
    home: 'Back to home',
    support: 'Contact support',
    copyright: `© ${new Date().getFullYear()} GUC`,
    footerSupport: 'Support',
  },
};

// ════════════════════════════════════════════════════════════════════════════
// ANIMATION VARIANTS (identiques à [locale]/not-found.tsx)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Container — stagger 80 ms entre enfants, délai initial 100 ms.
 */
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

/**
 * Enfant — fade + slide up 12px.
 */
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: 'easeOut' as const },
  },
};

/**
 * Icône — scale-in spring (rebond naturel).
 */
const iconVariants = {
  hidden: { scale: 0.85, opacity: 0 },
  visible: {
    scale: 1,
    opacity: 1,
    transition: { type: 'spring' as const, stiffness: 200, damping: 18 },
  },
};

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * 404 globale — contenu animé (motion + design XL + 2 CTAs + footer).
 *
 * @example Rendu par `app/global-not-found.tsx`
 *   ```tsx
 *   // Server shell :
 *   <html lang={lang}>
 *     <body>
 *       <GlobalNotFoundContent lang={lang} />
 *     </body>
 *   </html>
 *   ```
 */
export function GlobalNotFoundContent({ lang }: GlobalNotFoundContentProps) {
  const shouldReduceMotion = useReducedMotion();
  const initial = shouldReduceMotion ? false : 'hidden';
  const t = STRINGS[lang];

  return (
    <div className="bg-background flex min-h-svh flex-col">
      {/* ══════════════════════════════════════════════════════════════
       *  MAIN — contenu 404 animé
       * ══════════════════════════════════════════════════════════════ */}
      <main
        aria-labelledby="global-not-found-title"
        className="flex flex-1 items-center justify-center px-4 py-16 sm:py-24"
      >
        <motion.div
          initial={initial}
          animate="visible"
          variants={containerVariants}
          className="w-full max-w-md space-y-8 text-center"
        >
          {/* ── Icône XL ─────────────────────────────────────────── */}
          <motion.div variants={iconVariants} className="flex justify-center">
            <div className="border-border bg-muted/60 flex size-20 items-center justify-center rounded-2xl border shadow-sm">
              <HugeiconsIcon
                icon={FileNotFoundIcon}
                className="text-muted-foreground size-10"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>
          </motion.div>

          {/* ── Code 404 + titre + description ───────────────────── */}
          <motion.div variants={itemVariants} className="space-y-3">
            <p className="text-primary font-mono text-6xl font-bold tabular-nums tracking-tight">
              404
            </p>
            <h1
              id="global-not-found-title"
              role="alert"
              className="text-foreground text-2xl font-semibold tracking-tight"
            >
              {t.title}
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">{t.description}</p>
          </motion.div>

          {/* ── Deux CTAs ────────────────────────────────────────── */}
          <motion.div
            variants={itemVariants}
            className="flex flex-col gap-2 sm:flex-row sm:justify-center"
          >
            <a
              href={`/${lang}`}
              className={cn(
                'bg-primary text-primary-foreground hover:bg-primary/90',
                'inline-flex h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-medium shadow-sm transition-all hover:shadow-md',
                'focus-visible:ring-ring/20 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2',
              )}
            >
              <HugeiconsIcon
                icon={Home01Icon}
                className="size-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              {t.home}
            </a>
            <a
              href={`/${lang}/support`}
              className={cn(
                'border-border bg-background hover:bg-muted/50',
                'inline-flex h-11 items-center justify-center gap-2 rounded-md border px-5 text-sm font-medium transition-colors',
                'focus-visible:ring-ring/20 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2',
              )}
            >
              <HugeiconsIcon
                icon={CustomerSupportFreeIcons}
                className="size-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              {t.support}
            </a>
          </motion.div>
        </motion.div>
      </main>

      {/* ══════════════════════════════════════════════════════════════
       *  MINI-FOOTER — remplace <CompactFooter /> (i18n absent)
       *
       *  ⚠️ `CompactFooter` appelle `useTranslations` → throw ici
       *     (pas de NextIntlClientProvider). Ce mini-footer reproduit
       *     la parité visuelle avec 2 lignes hardcodées.
       * ══════════════════════════════════════════════════════════════ */}
      <footer className="border-border/60 bg-muted/20 mt-auto border-t">
        <div className="text-muted-foreground mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs sm:flex-row">
          <p>{t.copyright}</p>
          <a
            href={`/${lang}/support`}
            className="hover:text-foreground font-medium underline-offset-4 transition-colors hover:underline"
          >
            {t.footerSupport}
          </a>
        </div>
      </footer>
    </div>
  );
}

GlobalNotFoundContent.displayName = 'GlobalNotFoundContent';
