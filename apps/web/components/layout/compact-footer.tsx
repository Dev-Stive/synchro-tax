/**
 * Rôle : **Footer ultra-compact** pour les pages standalone
 * (`loading.tsx`, `not-found.tsx`, `error.tsx`). **Délibérément
 * distinct de `<AppFooter>`** pour 3 raisons :
 *
 *   1. **Aucune dépendance auth** — `AppFooter` appelle `useAuth()`
 *      via son import de `LocaleSwitcher`/`UserMenu`. Sur une
 *      `error.tsx` qui capture une erreur d'authentification, cet
 *      appel cascade : `<AuthProvider>` peut throw à son tour, ce qui
 *      fait remonter l'erreur PLUS HAUT que `[locale]/error.tsx`
 *      (→ `global-error.tsx` absent → écran blanc). `CompactFooter`
 *      n'utilise QUE `next-intl` (déjà monté dans
 *      `[locale]/layout.tsx` avant tout enfant) → safe.
 *
 *   2. **Aucun contrôle interactif** — `AppFooter variant="minimal"`
 *      inclut `<ThemeToggle>` + `<LocaleSwitcher>`. Sur une page 404
 *      ou d'erreur, l'utilisateur veut SORTIR (retour accueil,
 *      support), pas jouer avec le thème. `CompactFooter` reste
 *      focalisé sur la sortie de secours.
 *
 *   3. **Surface de maintenance réduite** — `AppFooter` fait 300+
 *      lignes (sections, newsletter, brand). `CompactFooter` fait
 *      ~50 lignes. Moins de surface = moins de risque de régression
 *      sur une page rarement testée (404).
 *
 * ⚠️ **`'use client'` requis** — `not-found.tsx` et `error.tsx` sont
 *    Client Components (motion, hooks). Ils ne peuvent PAS importer
 *    un Server Component. `CompactFooter` doit donc être Client.
 *    Coût bundle négligeable (~1 KB gzip).
 *
 * ⚠️ **`useTranslations` — dépend de `NextIntlClientProvider`** —
 *    fourni par `[locale]/layout.tsx`. Si le LAYOUT lui-même throw,
 *    `error.tsx` n'est PAS rendu (Next.js remonte au `global-error`).
 *    Donc en pratique, le provider est toujours disponible quand
 *    `CompactFooter` est rendu.
 *
 * ⚠️ **Pas de `ThemeToggle` / `LocaleSwitcher`** — décision UX.
 *    L'utilisateur sur une page d'erreur n'a pas besoin d'interagir
 *    avec la langue ou le thème. Sa priorité = accéder au support
 *    ou retourner à l'accueil. Si tu veux VRAIMENT ces contrôles
 *    sur une page d'erreur un jour, utilise `<AppFooter variant="minimal" />`
 *    consciemment (avec le risque auth accepté).
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link` — locale-aware)
 *   - `@/lib/constants/config` (`APP` — name)
 *   - `@/lib/constants/routes` (`EXTERNAL_LINKS`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `app/[locale]/loading.tsx`
 *   - `app/[locale]/not-found.tsx`
 *   - `app/[locale]/error.tsx`
 *
 * Migrations d'origine : aucune (composant UI pur).
 */

'use client';

import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/navigation';
import { APP } from '@/lib/constants/config';
import { EXTERNAL_LINKS } from '@/lib/constants/routes';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<CompactFooter>`.
 */
export interface CompactFooterProps {
  /**
   * Classe CSS additionnelle — permet d'ajuster la marge haute
   * (`mt-auto` pour pousser en bas sur un `flex-col min-h-svh`) ou
   * la bordure.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Footer ultra-compact — copyright + 3 liens neutres.
 *
 * @example Layout flex (pousse en bas)
 *   ```tsx
 *   <div className="flex min-h-svh flex-col">
 *     <main className="flex-1">{...}</main>
 *     <CompactFooter />
 *   </div>
 *   ```
 */
export function CompactFooter({ className }: CompactFooterProps) {
  const t = useTranslations('common.footer');
  const year = new Date().getFullYear();

  return (
    <footer className={cn('border-border/60 bg-muted/20 mt-auto border-t', className)}>
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs sm:flex-row">
        <p className="text-muted-foreground">
          © {year} {APP.name}
          <span className="text-muted-foreground/60 ml-2 font-mono">v{APP.version}</span>
        </p>
        <nav aria-label={t('sections.navigation')} className="flex items-center gap-3">
          <Link
            href="/support"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {t('links.help')}
          </Link>
          <span className="text-border" aria-hidden>
            ·
          </span>
          <a
            href={EXTERNAL_LINKS.terms}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {t('links.terms')}
          </a>
          <span className="text-border" aria-hidden>
            ·
          </span>
          <a
            href={EXTERNAL_LINKS.privacy}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {t('links.privacy')}
          </a>
        </nav>
      </div>
    </footer>
  );
}

CompactFooter.displayName = 'CompactFooter';
