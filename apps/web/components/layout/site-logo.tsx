/**
 * Rôle : **Logo identitaire GUC** — rend le bloc marque + wordmark +
 * tag gouvernemental + sous-titre dans une composition réutilisable.
 * Extrait du `landing-page` collègue où il était dupliqué 3 fois
 * (`<header>`, `<footer>`, `<auth-split>`), centralisé ici avec
 * variants `compact` / `default` / `mark-only` et tailles `sm` / `md` /
 * `lg`.
 *
 * **Marque (mark)** — 2 modes de rendu :
 *
 *   1. **`logoSrc` fourni** → `<img>` (fichier logo officiel). Support
 *      `darkLogoSrc` pour variante dark mode (2 `<img>` superposés,
 *      l'un `dark:hidden`, l'autre `hidden dark:block`). Le fond de
 *      la marque devient `bg-transparent` (auto-détection) —
 *      surchargeable via `markClassName`.
 *
 *   2. **`logoSrc` absent** → fallback `<BankIcon />` sur fond
 *      `bg-sidebar-primary` (navy brand). Comportement historique
 *      préservé (compatibilité).
 *
 * **3 variantes** :
 *
 *   1. **`variant="default"`** — marque + wordmark `GUC` + tag
 *      `MINFI / DGI` + sous-titre « Guichet Unique du Contribuable ·
 *      Cameroun » (masqué sur mobile). Usage : header public,
 *      footer, page auth.
 *
 *   2. **`variant="compact"`** — marque + wordmark uniquement (pas de
 *      tag, pas de sous-titre). Usage : sidebar (app), topbar dense,
 *      menu mobile.
 *
 *   3. **`variant="mark-only"`** — uniquement la marque (image ou
 *      carré navy avec icône). Usage : sidebar repliée, favicon,
 *      icône seule, logo wide (wordmark intégré à l'image).
 *
 * ⚠️ **Image logo — `object-contain`** — l'image est rendue dans un
 *    conteneur carré (`size-9` / `size-11` / `size-14`) avec
 *    `object-contain` pour préserver l'aspect ratio. Un logo wide
 *    (wordmark inclus) sera centré verticalement. Pour un rendu
 *    custom, passer `markClassName="w-32 h-auto"` (le caller gère
 *    les dimensions).
 *
 * ⚠️ **Fallback image → icône** — si le fichier logo échoue à charger
 *    (`onError`), le composant bascule automatiquement sur
 *    `<BankIcon />` (via `useState`). Pas de `<img>` cassé visible.
 *
 * ⚠️ **Dark mode — 2 `<img>` superposés** — quand `darkLogoSrc` est
 *    fourni :
 *      - `<img src={logoSrc} className="… dark:hidden" />` — visible
 *        en clair, caché en sombre ;
 *      - `<img src={darkLogoSrc} className="… hidden dark:block" />`
 *        — visible en sombre, caché en clair.
 *    Ne PAS utiliser `<picture><source media="(prefers-color-scheme:
 *    dark)">` — Tailwind `dark:` utilise la classe `.dark` sur
 *    `<html>`, PAS la media query système. Les deux mécanismes sont
 *    indépendants.
 *
 * ⚠️ **`priority` (défaut `false`)** — passe `loading="eager"` +
 *    `fetchPriority="high"` sur l'image. À activer dans le header
 *    public (LCP). Laisser `false` dans les contextes secondaires
 *    (footer, sidebar replié).
 *
 * ⚠️ **Alt text — auto-détecté** :
 *      - `variant="mark-only"` → `alt = "GUC"` (le logo porte TOUT
 *        le sens, un lecteur d'écran doit le lire) ;
 *      - autres variants → `alt = ""` (décoratif, le texte GUC à
 *        côté porte l'information accessible).
 *    Surchargeable via `alt` si le caller a un contexte spécifique
 *    (« GUC Cameroun » vs « GUC »).
 *
 * ⚠️ **Tokens obligatoires** — quand `logoSrc` est absent, la marque
 *    utilise `bg-sidebar-primary` (navy brand). Le tag utilise
 *    `bg-secondary text-secondary-foreground`. Le sous-titre utilise
 *    `text-muted-foreground`. **Aucun hex hardcodé** — sinon le
 *    dark mode casse (les tokens basculent, pas les hex).
 *
 * ⚠️ **Lien optionnel** — `href` par défaut `/` (Link i18n).
 *    `href={null}` désactive le wrapper `<Link>` et rend un `<div>`
 *    (utile si le logo est déjà dans un lien parent, pour éviter
 *    `<a><a></a></a>` — HTML invalide).
 *
 * ⚠️ **`onClick` optionnel** — utile dans les `<Sheet>` mobiles
 *    (fermer le Sheet après navigation). Le composant n'appelle
 *    PAS `router.push` — c'est le rôle du caller (composition Link).
 *
 * ⚠️ **`'use client'` — justification** — le composant utilise
 *    `useState` pour l'error fallback (`onError` sur `<img>`). Un
 *    consommateur RSC (Server Component) devra créer un boundary
 *    client automatiquement (Next.js gère). Aucune conséquence
 *    fonctionnelle — juste une frontière de rendu.
 *
 * Dépend de :
 *   - `react` (`useState`)
 *   - `@/i18n/navigation` (`Link` — locale-aware)
 *   - `@hugeicons/core-free-icons` (`BankIcon` — fallback)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-sidebar.tsx` — `variant="compact" size="md"`
 *   - `components/layout/public-site-header.tsx` — `variant="default" size="md"`
 *   - `components/layout/app-footer.tsx` — `variant="default" size="sm"`
 *   - `components/layout/auth-split-layout.tsx` — `variant="default" size="lg"`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import { useState } from 'react';

import { BankIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Link } from '@/i18n/navigation';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variante visuelle du logo.
 *
 *   - `'default'` — marque + wordmark + tag + sous-titre ;
 *   - `'compact'` — marque + wordmark (pas de tag ni sous-titre) ;
 *   - `'mark-only'` — marque seule (image ou carré navy + icône).
 */
export type SiteLogoVariant = 'default' | 'compact' | 'mark-only';

/**
 * Taille du logo (impacte marque, wordmark et sous-titre
 * proportionnellement).
 *
 *   - `'sm'` — marque `size-9`, wordmark `text-sm` ;
 *   - `'md'` — marque `size-11`, wordmark `text-base` (défaut) ;
 *   - `'lg'` — marque `size-14`, wordmark `text-lg`.
 */
export type SiteLogoSize = 'sm' | 'md' | 'lg';

/**
 * Props du `<SiteLogo>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — le composant est
 *    utilisé dans 4 contextes (header, footer, sidebar, auth) avec
 *    des besoins différents. Chaque prop doit être auto-documentée.
 */
export interface SiteLogoProps {
  /**
   * Variante visuelle (défaut `'default'`).
   *
   * ⚠️ Utiliser `'compact'` dans une sidebar et `'mark-only'` en
   *    mode replié pour éviter les débordements.
   */
  variant?: SiteLogoVariant;

  /**
   * Taille du logo (défaut `'md'`).
   *
   * ⚠️ `'lg'` est réservé aux pages auth (`auth-split-layout`) et au
   *    footer — dans une sidebar dense, préférer `'sm'` ou `'md'`.
   */
  size?: SiteLogoSize;

  /**
   * Destination du lien.
   *
   *   - `string` (défaut `'/'`) — wrap dans `<Link>` i18n ;
   *   - `null` — pas de lien, rend un `<div>` (utile si déjà dans un
   *     `<Link>` parent — évite `<a><a></a></a>`).
   */
  href?: string | null;

  /**
   * URL de l'image logo (light mode).
   *
   * ⚠️ **Format recommandé** : SVG ou PNG transparent, carré
   *    (`1:1`) ou wordmark (`~4:1`). Le rendu utilise
   *    `object-contain` (pas de déformation).
   *
   * ⚠️ **Fallback** : si l'image échoue à charger, le composant
   *    bascule automatiquement sur `<BankIcon />` (via `onError`).
   *    Aucune erreur visible côté UI.
   *
   * ⚠️ **Absent** → fallback immédiat sur `<BankIcon />` sur fond
   *    navy (`bg-sidebar-primary`) — comportement historique.
   */
  logoSrc?: string;

  /**
   * URL de l'image logo pour le mode sombre (optionnel).
   *
   * ⚠️ **Si fourni** — 2 `<img>` superposés (un `dark:hidden`, un
   *    `hidden dark:block`). Le dark mode utilise la classe `.dark`
   *    sur `<html>` (Tailwind), PAS la media query système — ne PAS
   *    utiliser `<picture><source media="(prefers-color-scheme: dark)">`.
   *
   * ⚠️ **Si absent** — l'image `logoSrc` s'affiche en clair ET en
   *    sombre (le caller garantit la compatibilité, ex. logo noir
   *    sur fond clair qui fonctionne dans les deux modes).
   */
  darkLogoSrc?: string;

  /**
   * Texte alternatif de l'image logo.
   *
   * ⚠️ **Auto-détecté** :
   *      - `variant="mark-only"` → `'GUC'` (le logo porte tout le
   *        sens accessible) ;
   *      - autres variants → `''` (décoratif, le wordmark « GUC » à
   *        côté porte l'information).
   *    Surcharger si le contexte exige plus de précision
   *    (« GUC Cameroun », « Portail MINFI/DGI »…).
   */
  alt?: string;

  /**
   * `true` → `loading="eager"` + `fetchPriority="high"` sur
   * l'image. À activer dans le header public (LCP critique).
   *
   * ⚠️ Défaut `false` — laisser `false` en footer / sidebar /
   *    auth pour ne pas polluer le preload de la page d'accueil.
   */
  priority?: boolean;

  /**
   * Afficher le tag `MINFI / DGI` (défaut `true`).
   *
   * ⚠️ Ignoré si `variant !== 'default'` (compact et mark-only
   *    n'affichent jamais le tag).
   */
  showGovernmentTag?: boolean;

  /**
   * Afficher le sous-titre « Guichet Unique du Contribuable ·
   * Cameroun » (défaut `true`, masqué en `< sm` par `hidden sm:block`).
   *
   * ⚠️ Ignoré si `variant !== 'default'`.
   */
  showSubtitle?: boolean;

  /**
   * Callback au clic sur le lien (utile pour fermer un Sheet mobile
   * après navigation). N'affecte PAS la navigation.
   */
  onClick?: () => void;

  /**
   * Classe CSS additionnelle sur le conteneur racine (utile pour
   * ajuster marges, `min-w-0` en sidebar, etc.).
   */
  className?: string;

  /**
   * Classe CSS additionnelle sur le conteneur de la marque (le
   * carré ou l'image).
   *
   * ⚠️ **Cas d'usage — logo wide** : pour un logo qui inclut le
   *    wordmark (~4:1), passer `markClassName="w-32 h-auto"` pour
   *    sortir du carré `size-N` par défaut.
   *
   * ⚠️ **Cas d'usage — padding** : pour un logo qui a besoin de
   *    respirer, passer `markClassName="p-1"`.
   *
   * ⚠️ **Cas d'usage — fond transparent forcé** : si le logo a
   *    déjà un fond intégré, `markClassName="bg-transparent"` (par
   *    défaut la marque devient transparente dès que `logoSrc` est
   *    fourni, mais ce prop force l'inverse si besoin).
   */
  markClassName?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Classes de taille de la marque (carré navy ou conteneur image).
 *
 * ⚠️ `bg-sidebar-primary` est appliqué conditionnellement — voir
 *    `showMarkBackground` dans le composant. Un logo image a son
 *    propre fond (transparent ou coloré) — on n'ajoute pas le navy
 *    par-dessus.
 */
const MARK_SIZE_CLASSES: Record<SiteLogoSize, string> = {
  sm: 'size-9',
  md: 'size-11',
  lg: 'size-14',
};

/**
 * Taille de l'icône `BankIcon` (fallback) à l'intérieur de la marque.
 */
const MARK_ICON_SIZE_CLASSES: Record<SiteLogoSize, string> = {
  sm: 'size-4',
  md: 'size-6',
  lg: 'size-7',
};

/**
 * Taille du wordmark `GUC`.
 */
const WORDMARK_SIZE_CLASSES: Record<SiteLogoSize, string> = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
};

/**
 * Taille du sous-titre.
 */
const SUBTITLE_SIZE_CLASSES: Record<SiteLogoSize, string> = {
  sm: 'text-[10px]',
  md: 'text-xs',
  lg: 'text-sm',
};

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Logo identitaire GUC — image logo (avec fallback icon) + wordmark
 * + tag + sous-titre.
 *
 * @example Header public — logo image (light + dark)
 *   ```tsx
 *   <SiteLogo
 *     href="/"
 *     variant="default"
 *     size="md"
 *     logoSrc="/branding/guc-logo.svg"
 *     darkLogoSrc="/branding/guc-logo-dark.svg"
 *     priority
 *   />
 *   ```
 *
 * @example Sidebar app — logo compact (image)
 *   ```tsx
 *   <SiteLogo
 *     variant="compact"
 *     size="sm"
 *     logoSrc="/branding/guc-mark.svg"
 *   />
 *   ```
 *
 * @example Mode replié — logo wide (wordmark intégré)
 *   ```tsx
 *   <SiteLogo
 *     variant="mark-only"
 *     logoSrc="/branding/guc-full.svg"
 *     markClassName="w-32 h-auto"
 *   />
 *   ```
 *
 * @example Fallback icon (pas d'image fournie)
 *   ```tsx
 *   <SiteLogo variant="compact" size="sm" />
 *   // → carré navy + BankIcon (comportement historique)
 *   ```
 *
 * @example Sheet mobile (fermer au clic)
 *   ```tsx
 *   <SiteLogo
 *     href="/"
 *     logoSrc="/branding/guc-logo.svg"
 *     onClick={() => setSheetOpen(false)}
 *   />
 *   ```
 */
export function SiteLogo({
  variant = 'default',
  size = 'md',
  href = '/',
  logoSrc,
  darkLogoSrc,
  alt,
  priority = false,
  showGovernmentTag = true,
  showSubtitle = true,
  onClick,
  className,
  markClassName,
}: SiteLogoProps) {
  // ⚠️ **State local — fallback image cassée** — bascule sur BankIcon
  //    si l'image échoue. Ne réinitialise PAS si `logoSrc` change
  //    dynamiquement (comportement attendu — le caller fournit une
  //    URL stable).
  const [imgError, setImgError] = useState(false);

  const isDefault = variant === 'default';
  const isMarkOnly = variant === 'mark-only';

  // ── Décisions de rendu ─────────────────────────────────────────────

  /**
   * Faut-il afficher l'image logo (ou le fallback icon) ?
   * `true` = image affichée, `false` = fallback icon.
   */
  const showImage = Boolean(logoSrc) && !imgError;

  /**
   * Faut-il afficher le fond navy derrière la marque ?
   *
   *   - Image logo → `false` (l'image a son propre fond) ;
   *   - Fallback icon → `true` (l'icône nécessite un contraste).
   *
   * ⚠️ `markClassName` peut surcharger ce choix via `bg-transparent`
   *    ou une autre classe de fond.
   */
  const showMarkBackground = !showImage;

  /**
   * Alt text — auto-détecté :
   *   - `mark-only` → le logo porte tout le sens, alt = "GUC" ;
   *   - autres → décoratif, alt = "" (le wordmark texte porte le sens).
   */
  const resolvedAlt = alt ?? (isMarkOnly ? 'GUC' : '');

  /**
   * Attributs de chargement de l'image :
   *   - `priority=true` → `loading="eager"` + `fetchPriority="high"`
   *     (LCP) ;
   *   - `priority=false` → `loading="lazy"` + `fetchPriority="auto"`.
   */
  const imgLoadingProps = priority
    ? { loading: 'eager' as const, fetchPriority: 'high' as const }
    : { loading: 'lazy' as const, fetchPriority: 'auto' as const };

  // ── Marque (image OU carré navy + icône) ──────────────────────────
  const mark = (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-lg',
        showMarkBackground && 'bg-sidebar-primary text-sidebar-primary-foreground',
        MARK_SIZE_CLASSES[size],
        markClassName,
      )}
      data-slot="site-logo-mark"
    >
      {showImage ? (
        <>
          {/* Light mode (toujours rendu, caché en dark si darkLogoSrc fourni) */}
          <img
            src={logoSrc}
            alt={resolvedAlt}
            className={cn('size-full object-contain', darkLogoSrc && 'dark:hidden')}
            onError={() => setImgError(true)}
            {...imgLoadingProps}
            data-slot="site-logo-img"
          />
          {/* Dark mode (uniquement si darkLogoSrc fourni) */}
          {darkLogoSrc && (
            <img
              src={darkLogoSrc}
              alt={resolvedAlt}
              className="hidden size-full object-contain dark:block"
              onError={() => setImgError(true)}
              {...imgLoadingProps}
              data-slot="site-logo-img-dark"
            />
          )}
        </>
      ) : (
        <HugeiconsIcon
          icon={BankIcon}
          className={MARK_ICON_SIZE_CLASSES[size]}
          aria-hidden="true"
          data-slot="site-logo-icon"
        />
      )}
    </span>
  );

  // ── Contenu (marque + wordmark + tag + sous-titre) ────────────────
  const content = (
    <span className="flex min-w-0 items-center gap-3">
      {mark}
      {!isMarkOnly && (
        <span className="min-w-0">
          {/* Wordmark + tag */}
          <span
            className={cn(
              'text-foreground flex items-center gap-2 font-bold',
              WORDMARK_SIZE_CLASSES[size],
            )}
          >
            GUC
            {isDefault && showGovernmentTag && (
              <span className="bg-secondary text-secondary-foreground rounded px-1.5 py-0.5 text-[10px] font-medium">
                MINFI / DGI
              </span>
            )}
          </span>
          {/* Sous-titre (masqué en < sm) */}
          {isDefault && showSubtitle && (
            <span
              className={cn('text-muted-foreground hidden sm:block', SUBTITLE_SIZE_CLASSES[size])}
            >
              Guichet Unique du Contribuable · Cameroun
            </span>
          )}
        </span>
      )}
    </span>
  );

  // ── Wrapper : Link ou div ──────────────────────────────────────────
  if (href === null) {
    return (
      <div className={cn('inline-flex items-center', className)} data-slot="site-logo">
        {content}
      </div>
    );
  }

  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        'inline-flex items-center',
        'focus-visible:ring-ring rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        className,
      )}
      aria-label="GUC Cameroun, accueil"
      data-slot="site-logo"
    >
      {content}
    </Link>
  );
}

SiteLogo.displayName = 'SiteLogo';
