/**
 * Rôle : **Loading global du segment `[locale]`** — rendu par Next.js
 * pendant le chargement d'un Server Component (route transition,
 * streaming Suspense). Utilise le composant `<Loading>` du catalogue
 * commun (`@/components/common/loading`) au lieu d'un skeleton
 * ad-hoc.
 *
 * **Server Component — pas de `'use client'`** — aucun state, aucun
 * hook. Le rendu SSR est immédiat (0 JS avant affichage).
 *
 * **Structure 3 blocs** :
 *   1. **Header brandé** — `<Loading variant="spinner" size="xl" />`
 *      centré verticalement + titre « Chargement… » + sous-titre.
 *   2. **Footer compact** — `<CompactFooter />`.
 *
 * ⚠️ **Pourquoi `<Loading>` et PAS `<Spinner>` directement** — la
 *    façade `<Loading>` gère :
 *      - l'`aria-live="polite"` + `role="status"` (accessibilité) ;
 *      - le label optionnel (rendu sous le spinner si `label` fourni) ;
 *      - le switch `variant="spinner" | "dots"` (extensible futur).
 *    Utiliser `<Spinner>` directement nécessiterait de re-câbler ces
 *    3 responsabilités à chaque call site.
 *
 * ⚠️ **Pas de skeleton card** — décision produit : sur une route
 *    transition, le loading est bref (< 1 s). Un skeleton complexe
 *    (formules, boutons, lignes) crée une impression de « travail
 *    inutile » et peut flash-passer si la page cible charge vite.
 *    Un spinner + titre propre suffit à signaler « ça charge ».
 *
 * ⚠️ **`aria-busy="true"` + `aria-live="polite"`** — sur le `<main>`
 *    pour annoncer l'état aux lecteurs d'écran. Le `<p className="sr-only">`
 *    fournit le texte équivalent (redondance, mais certains screen
 *    readers ne lisent pas le `aria-busy`).
 *
 * ⚠️ **`prefers-reduced-motion`** — géré par `<Spinner>` en interne
 *    (`motion-safe:animate-spin` → statique si `reduce`).
 *
 * Dépend de :
 *   - `@/components/common/loading` (`Loading`)
 *   - `@/components/layout/compact-footer` (`CompactFooter`)
 *
 * Utilisé par : Next.js automatiquement (Suspense boundary du segment
 * `[locale]`).
 *
 * Migrations d'origine : aucune (composant UI pur).
 */

import { Loading } from '@/components/common/loading';
import { CompactFooter } from '@/components/layout/compact-footer';

/**
 * Loading global — affiché pendant le chargement du segment `[locale]`.
 *
 * @example Route transition vers `/o/:id/dashboard`
 *   ```tsx
 *   // Next.js rend automatiquement ce composant avant que
 *   // <DashboardPage> n'ait terminé son fetch serveur.
 *   <LocaleLoading />
 *   ```
 */
export default function LocaleLoading() {
  return (
    <div className="bg-background flex min-h-svh flex-col">
      {/* ══════════════════════════════════════════════════════════════
       *  MAIN — loading centré
       * ══════════════════════════════════════════════════════════════ */}
      <main
        aria-busy="true"
        aria-live="polite"
        className="flex flex-1 items-center justify-center px-4 py-12 sm:py-16"
      >
        <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
          {/* ── Spinner XL (via façade Loading) ──────────────────── */}
          <Loading
            variant="spinner"
            size="xl"
            label="Chargement…"
            className="[&_svg]:text-primary"
          />
        </div>
      </main>

      {/* ══════════════════════════════════════════════════════════════
       *  FOOTER COMPACT
       * ══════════════════════════════════════════════════════════════ */}
      <CompactFooter />
    </div>
  );
}
