/**
 * Rôle : **Layout split-screen des pages auth** — 2 colonnes
 * flottantes (inset) qui partagent l'écran : form (1/3, gauche) +
 * carousel/témoignages (2/3, droite). Supporte :
 *   - **6 variants** par type de page (login / register / verify /
 *     mfa / forgot / reset) ;
 *   - **org branding** (logo, hero text, background image, thème
 *     `--primary` override) ;
 *   - **orientation** par défaut (form gauche) ou reverse (form
 *     droite, carousel gauche) ;
 *   - **back button** optionnel au-dessus du form (retour vers
 *     `/login` ou autre).
 *
 * **Structure** :
 *
 *   ```
 *   <main className="flex flex-1 flex-col p-3 lg:p-4">   ← layout (auth)
 *     <div className="grid gap-3 lg:grid-cols-3 lg:gap-4 flex-1">  ← split
 *       <div className="bg-card rounded-2xl p-6 lg:p-8 lg:col-span-1 flex flex-col">
 *         [Top bar: Logo + Locale + Theme]
 *         [Back button ← si backHref]
 *         [Form content — children, centré verticalement]
 *       </div>
 *       <div className="hidden lg:block lg:col-span-2 rounded-2xl overflow-hidden">
 *         <AuthTestimonialCarousel organization={organization} />
 *       </div>
 *     </div>
 *   </main>
 *   ```
 *
 * ⚠️ **Split flottant (inset)** — les deux colonnes sont des
 *    **cards arrondies** (`rounded-2xl`) qui flottent dans un
 *    container `bg-muted/30`. Marges intérieures `p-3 lg:p-4` sur
 *    le wrapper. Gap `gap-3 lg:gap-4` entre les deux colonnes.
 *    Effet "floating split" — pas collé aux bords du viewport.
 *
 * ⚠️ **1/3 + 2/3** — `lg:grid-cols-3` + form `lg:col-span-1` +
 *    carousel `lg:col-span-2`. Le form prend 1 colonne (33 %),
 *    le carousel 2 colonnes (67 %). Sur mobile (`< lg`), le
 *    carousel est masqué — le form prend 100 % avec `w-full max-w-sm`.
 *
 * ⚠️ **Responsive mobile** — le carousel est `hidden lg:block`.
 *    Sur mobile, seul le form reste visible, centré dans un card
 *    pleine largeur (mais limité à `max-w-sm` pour la lisibilité).
 *    Pas de "carousel sous le form" — mauvais UX.
 *
 * ⚠️ **Variants — personnalisation par page** — le `variant` prop
 *    n'influence PAS la structure (même split). Il est transmis
 *    au carousel pour permettre :
 *      - contenu adapté (témoignages business pour login,
 *        benefits pour register, security tips pour mfa/verify,
 *        empathy pour forgot/reset) ;
 *      - icône / accent de la card form (déjà géré par le form
 *        lui-même via son propre Header — pas besoin ici).
 *    Aujourd'hui le carousel utilise les mêmes témoignages pour
 *    tous les variants (extensible plus tard).
 *
 * ⚠️ **Org branding** — si `organization` fourni :
 *      - `AuthTestimonialCarousel` bascule en mode org (image +
 *        hero text) ;
 *      - le thème `organization.theme.primaryColor` override
 *        `--primary` via `style` sur le wrapper racine.
 *
 * ⚠️ **Back button** — `backHref` optionnel. Si fourni, rendu
 *    au-dessus du form (petit bouton ghost `← Retour` avec
 *    `ArrowLeft01Icon`). Ne PAS mettre de back sur `/login` (point
 *    d'entrée). Utile sur `/register`, `/verify`, `/mfa`,
 *    `/password/forgot`, `/password/reset` , `/password/new`.
 *
 * ⚠️ **Top bar** — Logo `compact` à gauche + `LocaleSwitcher` +
 *    `ThemeToggle` à droite. Le logo est le seul élément
 *    "branding GUC" persistant (le carousel et le form changent).
 *    PAS de `bg` sur la top bar — fond card unifié.
 *
 * ⚠️ **Pas de footer** — le footer est rendu par `(auth)/layout.tsx`
 *    EN DEHORS du split (sous les deux colonnes). Le split lui-même
 *    ne contient pas de footer. Évite la duplication sur mobile
 *    (le carousel est caché, le footer reste).
 *
 * ⚠️ **Pas de min-h ici** — le `min-h-svh` est porté par
 *    `(auth)/layout.tsx`. Le split utilise `flex-1` pour prendre
 *    tout l'espace disponible entre le haut et le footer.
 *
 * ⚠️ **Scroll interne du form** — le shell `(auth)/layout.tsx` est
 *    fixé à la hauteur du viewport, la row de grille est fixée à
 *    `minmax(0, 1fr)`, et le contenu du form scrolle en interne
 *    (`overflow-y-auto`). Résultat : un form long ne pousse pas le
 *    carousel vers le bas ni ne fait défiler le document.
 *
 *    Cela s'applique aussi sur mobile : le scroll reste dans la zone
 *    du formulaire et sa barre est masquée (`no-scrollbar`).
 *
 * ⚠️ **Pas de `bg-card` sur les children** — les flows/pages auth
 *    sont transparents (le split fournit `bg-card rounded-2xl
 *    p-6 lg:p-8`). Un flow qui aurait son propre `bg-card` créerait
 *    une double card.
 *
 * ⚠️ **Orientation reverse** — `orientation="reverse"` place le
 *    carousel à GAUCHE (col-span-2) et le form à DROITE (col-span-1).
 *    Utile sur `/register` pour casser la monotonie visuelle entre
 *    login et register. Aucune logique supplémentaires — juste
 *    `lg:order-*` sur les deux colonnes.
 *
 * Dépend de :
 *   - `react` (`ReactNode`)
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/components/auth/auth-testimonial-carousel`
 *     (`AuthTestimonialCarousel`)
 *   - `@/components/layout/site-logo` (`SiteLogo`)
 *   - `@/components/layout/locale-switcher` (`LocaleSwitcher`)
 *   - `@/components/layout/theme-toggle` (`ThemeToggle`)
 *   - `@workspace/contracts` (`PublicOrganizationLookup`)
 *   - `@hugeicons/core-free-icons` (`ArrowLeft01Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/login/page.tsx`
 *   - `app/[locale]/(auth)/login/[slug]/page.tsx`
 *   - `app/[locale]/(auth)/register/page.tsx`
 *   - `app/[locale]/(auth)/verify/page.tsx`
 *   - `app/[locale]/(auth)/mfa/page.tsx`
 *   - `app/[locale]/(auth)/password/forgot/page.tsx`
 *   - `app/[locale]/(auth)/password/reset/page.tsx`
 *   - `app/[locale]/(auth)/password/new/page.tsx`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import type { ReactNode } from 'react';

import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { PublicOrganizationLookup } from '@workspace/contracts';

import { AuthTestimonialCarousel } from '@/components/auth/auth-testimonial-carousel';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import { SiteLogo } from '@/components/layout/site-logo';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Link } from '@/i18n/navigation';
import { organizationFontFamilyStack } from '@/lib/utils/organization-font-family';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variant = type de page auth. Transmis au carousel pour futur
 * personnalisation du contenu (témoignages par contexte).
 */
export type AuthSplitLayoutVariant = 'login' | 'register' | 'verify' | 'mfa' | 'forgot' | 'reset';

/**
 * Orientation du split.
 *
 *   - `'default'` — form à gauche (1/3), carousel à droite (2/3) ;
 *   - `'reverse'` — carousel à gauche (2/3), form à droite (1/3).
 */
export type AuthSplitLayoutOrientation = 'default' | 'reverse';

/**
 * Props du `<AuthSplitLayout>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — le layout est
 *    partagé par 7 pages auth avec des besoins différents.
 */
export interface AuthSplitLayoutProps {
  /** Variant (type de page auth). */
  variant: AuthSplitLayoutVariant;

  /**
   * Contenu du form (généralement `<LoginFlow>`, `<RegisterFlow>`…).
   * Sera wrappé dans un container `max-w-sm` centré verticalement
   * dans la colonne gauche (ou droite en reverse).
   */
  children: ReactNode;

  /**
   * Organisation — si fourni, active le mode org-branded du carousel
   * (image + hero text) + override le thème `--primary`.
   */
  organization?: PublicOrganizationLookup;

  /**
   * Orientation du split (défaut `'default'`).
   */
  orientation?: AuthSplitLayoutOrientation;

  /**
   * URL du bouton back (retour). Si absent, pas de bouton.
   * Ex : `/login` sur `/register`, `/register` sur `/verify`, etc.
   */
  backHref?: string;

  /**
   * Afficher le logo en haut à gauche (défaut `true`).
   */
  showLogo?: boolean;

  /**
   * Afficher le sélecteur de langue en haut à droite (défaut `true`).
   */
  showLocale?: boolean;

  /**
   * Afficher le toggle thème en haut à droite (défaut `true`).
   */
  showTheme?: boolean;

  /**
   * Afficher le carousel de témoignages (colonne droite 2/3,
   * défaut `true`).
   *
   * ⚠️ **Passer `false`** quand le contenu central est un état
   *    autonome qui n'a pas besoin du carousel (ex.
   *    `<OrganizationNotFound>`, page d'erreur métier). Le carousel
   *    est démonté et la colonne form prend toute la largeur
   *    (`lg:grid-cols-1`), le contenu restant centré sur `max-w-md`.
   *
   * ⚠️ **Pas de fallback** — la colonne droite disparaît
   *    complètement (pas d'empty state, pas de fond navy vide).
   *    C'est volontaire : l'utilisateur ne doit pas se demander
   *    pourquoi un panneau vide est affiché.
   */
  showCarousel?: boolean;

  /**
   * Classe CSS additionnelle sur le wrapper racine.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Extrait les overrides de thème d'une organisation (JSONB → `style`).
 *
 * ⚠️ **Validation runtime** — `theme` est un `Record<string, unknown>`
 *    (JSONB). On filtre par `typeof` avant usage. Un champ manquant
 *    ou mal typé est ignoré (pas de crash).
 *
 * ⚠️ **`--primary` override** — Tailwind v4 lit les couleurs via
 *    `oklch(var(--primary))`. Override via `style={{ '--primary':
 *    '...' }}` propage la couleur aux composants shadcn du sous-arbre.
 *    Sur le wrapper racine du split, ça affecte les deux colonnes.
 *
 * @internal
 */
function extractThemeOverrides(theme: Record<string, unknown>): {
  style: React.CSSProperties;
} {
  const primaryColor = typeof theme.primaryColor === 'string' ? theme.primaryColor : undefined;
  const fontFamily =
    typeof theme.fontFamily === 'string'
      ? organizationFontFamilyStack(theme.fontFamily)
      : undefined;

  return {
    style: {
      ...(primaryColor ? { ['--primary' as string]: primaryColor } : {}),
      ...(fontFamily ? { fontFamily } : {}),
    },
  };
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Split-screen auth layout — form 1/3 + carousel 2/3, floating,
 * org-aware, reverse optionnel.
 *
 * @example Login générique
 *   ```tsx
 *   <AuthSplitLayout variant="login">
 *     <LoginFlow />
 *     <OAuthFlow />
 *   </AuthSplitLayout>
 *   ```
 *
 * @example Login org-scoped avec back
 *   ```tsx
 *   <AuthSplitLayout
 *     variant="login"
 *     organization={org}
 *     backHref="/login"
 *   >
 *     <LoginFlow organization={org} />
 *     <OAuthFlow organization={org} />
 *   </AuthSplitLayout>
 *   ```
 *
 * @example Register avec split inversé
 *   ```tsx
 *   <AuthSplitLayout
 *     variant="register"
 *     orientation="reverse"
 *     backHref="/login"
 *   >
 *     <RegisterFlow />
 *   </AuthSplitLayout>
 *   ```
 */
export function AuthSplitLayout({
  variant,
  children,
  organization,
  orientation = 'default',
  backHref,
  showLogo = true,
  showLocale = true,
  showTheme = true,
  showCarousel = true,
  className,
}: AuthSplitLayoutProps) {
  const isReverse = orientation === 'reverse';

  // ── Theme overrides org (uniquement si org fournie) ───────────────
  const themeOverrides = organization
    ? extractThemeOverrides(organization.theme ?? {})
    : { style: undefined };

  return (
    <div
      className={cn(
        'bg-muted/30 flex min-h-0 flex-1 overflow-clip p-2 lg:p-1',
        'lg:min-h-0',
        className,
      )}
      style={themeOverrides.style}
    >
      <div
        className={cn(
          'grid min-h-0 w-full flex-1 grid-rows-1 gap-3 lg:gap-4',
          showCarousel ? 'lg:grid-cols-2' : 'lg:grid-cols-1',
        )}
      >
        {/* ════════════════════════════════════════════════════════════
         *  FORM COLUMN (1/3 si carousel, pleine largeur sinon)
         * ════════════════════════════════════════════════════════════ */}
        <div
          className={cn(
            'flex flex-col p-3 lg:p-3',
            'min-h-0',
            // Col-span et order uniquement utiles en mode 3 colonnes
            showCarousel && 'lg:col-span-1',
            showCarousel && isReverse && 'lg:order-1',
          )}
        >
          {/* ── Top bar : logo + locale + theme ──────────────────── */}
          {(showLogo || showLocale || showTheme) && (
            <div className="flex items-center justify-between gap-2">
              {showLogo ? <SiteLogo variant="default" size="lg" href="/" /> : <span aria-hidden />}
              <div className="flex items-center gap-1">
                {showTheme && <ThemeToggle variant="dropdown" size="sm" />}
                {showLocale && (
                  <LocaleSwitcher variant="compact" size="sm" align="end" side="bottom" />
                )}
              </div>
            </div>
          )}

          {/* ── Back button (optionnel) ──────────────────────────── */}
          {backHref && (
            <Link
              href={backHref}
              className="text-muted-foreground hover:text-foreground mt-6 inline-flex w-fit items-center gap-1.5 text-xs font-medium transition-colors"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} className="size-3.5" aria-hidden />
              <span>Retour</span>
            </Link>
          )}

          {/* Form content centers when short and scrolls inside the column when tall. */}
          <div className="no-scrollbar flex min-h-0 flex-1 items-start justify-center overflow-y-auto overscroll-contain py-6">
            <div className="my-auto w-full max-w-md">{children}</div>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════
         *  CAROUSEL COLUMN (2/3) — masquée si showCarousel=false
         * ════════════════════════════════════════════════════════════ */}
        {showCarousel && (
          <div
            className={cn(
              'bg-sidebar-primary relative hidden overflow-hidden rounded-2xl',
              'lg:col-span-1 lg:block',
              isReverse && 'lg:order-1',
            )}
          >
            <AuthTestimonialCarousel organization={organization} className="size-full" />
          </div>
        )}
      </div>
    </div>
  );
}

AuthSplitLayout.displayName = 'AuthSplitLayout';
