/**
 * Rôle : **États de chargement** — ensemble de primitives pour signaler
 * une activité asynchrone (fetch, mutation, suspens) avec différentes
 * variantes visuelles et tailles. Couvre tous les cas d'usage du projet
 * (bouton inline, page entière, tableau paginé, overlay modal).
 *
 * **5 exports** :
 *
 *   1. **`<Spinner size />`** — cercle animé (spinner SVG → CSS). Idéal
 *      dans un bouton (`disabled` + spinner inline) ou en inline.
 *
 *   2. **`<LoadingDots size />`** — 3 points pulsés. Plus « organique »
 *      qu'un spinner, adapté aux attentes courtes (< 2 s), chat,
 *      indicateur de saisie.
 *
 *   3. **`<LoadingRows rows cols />`** — squelette de tableau (N lignes
 *      × M colonnes de rectangles pulse). Utilisé en fallback de
 *      `<DataTable>` pendant le premier fetch.
 *
 *   4. **`<LoadingOverlay message? />`** — overlay plein écran
 *      semi-transparent + spinner centré + message optionnel. Bloque
 *      les interactions pendant une opération critique (logout,
 *      suppression).
 *
 *   5. **`<Loading variant size label />`** — façade unifiée
 *      (délègue à Spinner / LoadingDots). Utile quand le variant est
 *      dynamique (prop d'un composant parent).
 *
 * ⚠️ **Accessibilité WCAG** — chaque variante porte un `role="status"`
 *    ou `aria-live="polite"` + `aria-label` traduit. Un spinner
 *    silencieux est invisible pour un lecteur d'écran. Le `<span
 *    className="sr-only">` contient « Chargement… » par défaut.
 *
 * ⚠️ **`prefers-reduced-motion`** — les animations (rotation, pulsation)
 *    respectent automatiquement la préférence OS via Tailwind
 *    (`motion-safe:animate-spin`, `motion-safe:animate-pulse`). Un
 *    utilisateur avec `reduce` voit un état statique mais l'info
 *    textuelle reste (`sr-only`).
 *
 * ⚠️ **`Spinner` — SVG natif, pas d'icône** — un `<svg>` inline avec
 *    `animate-spin` évite d'importer une icône hugeicons juste pour
 *    tourner un cercle. Cohérent avec shadcn `button` qui utilise
 *    `Loader2` de lucide. Ici : cercle + arc visible → rotation.
 *
 * ⚠️ **Taille cohérente avec le contexte** :
 *      - `sm` (12 px) — inline dans un badge / texte
 *      - `md` (16 px) — dans un bouton (`<Button disabled>`)
 *      - `lg` (32 px) — centré sur une zone vide
 *      - `xl` (48 px) — overlay plein écran
 *
 * ⚠️ **`LoadingOverlay` — `backdrop-blur`** — applique
 *    `backdrop-blur-sm` + `bg-background/80` (semi-transparent). Bloque
 *    les clics via `pointer-events-auto` sur la div racine. NE PAS
 *    rendre dans un `<form>` sans `type="button"` sur les boutons
 *    internes — sinon un submit accidentel se produit.
 *
 * ⚠️ **`LoadingRows` — largeur dynamique** — chaque cellule utilise
 *    `w-full` avec une `maxWidth` pseudo-aléatoire déterministe basée
 *    sur l'index (pas de `Math.random()` — sinon hydration mismatch
 *    SSR/client). Déterministe via `(row * cols + col) % 100` en %.
 *
 * Dépend de :
 *   - `@hugeicons/react` (`HugeiconsIcon`) + `@hugeicons/core-free-icons`
 *     (`Loading03Icon` pour le label optionnel)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `app/__/loading.tsx` — fallback de Suspense (route segment)
 *   - `components/common/data-table.tsx` — premier fetch
 *   - `features/auth/components/*-form.tsx` — pendant `mutation.isPending`
 *   - `components/layout/notifications-popover.tsx` — fetch notifs
 *   - `features/_/flows/*-flow.tsx` — bouton submit pending
 *
 * Migrations d'origine : aucune (composant UI pur).
 */

'use client';

import { Loading03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/** Taille canonique — pilote le diamètre et le stroke-width du spinner. */
export type LoadingSize = 'sm' | 'md' | 'lg' | 'xl';

/**
 * Props de `<Spinner>`.
 */
export interface SpinnerProps {
  /** Taille (défaut `'md'`). */
  size?: LoadingSize;
  /** Classe CSS additionnelle sur le `<svg>`. */
  className?: string;
  /** Label accessible (défaut `'Chargement…'`). */
  ariaLabel?: string;
}

/**
 * Props de `<LoadingDots>`.
 */
export interface LoadingDotsProps {
  /** Taille des 3 points (défaut `'md'`). */
  size?: LoadingSize;
  /** Classe CSS additionnelle. */
  className?: string;
  /** Label accessible (défaut `'Chargement…'`). */
  ariaLabel?: string;
}

/**
 * Props de `<LoadingRows>`.
 */
export interface LoadingRowsProps {
  /** Nombre de lignes (défaut `5`). */
  rows?: number;
  /** Nombre de colonnes (défaut `4`). */
  cols?: number;
  /** Classe CSS additionnelle sur le conteneur. */
  className?: string;
}

/**
 * Props de `<LoadingOverlay>`.
 */
export interface LoadingOverlayProps {
  /** Message optionnel sous le spinner. */
  message?: string;
  /** Taille du spinner (défaut `'xl'`). */
  size?: LoadingSize;
  /** Classe CSS additionnelle sur la div racine. */
  className?: string;
}

/**
 * Props de `<Loading>` (façade unifiée).
 */
export interface LoadingProps {
  /** Variante (défaut `'spinner'`). */
  variant?: 'spinner' | 'dots';
  /** Taille (défaut `'md'`). */
  size?: LoadingSize;
  /** Label texte optionnel sous le loader. */
  label?: string;
  /** Classe CSS additionnelle. */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Mapping taille → (diamètre px, stroke-width px).
 * Aligné sur les tailles d'icônes shadcn (`size-4`, `size-6`, etc.).
 */
const SPINNER_DIMENSIONS: Record<LoadingSize, { size: number; stroke: number }> = {
  sm: { size: 12, stroke: 2 },
  md: { size: 16, stroke: 2 },
  lg: { size: 32, stroke: 3 },
  xl: { size: 48, stroke: 4 },
};

/**
 * Mapping taille → classes Tailwind pour `LoadingDots`.
 */
const DOTS_SIZE_CLASSES: Record<LoadingSize, string> = {
  sm: 'size-1 gap-1',
  md: 'size-1.5 gap-1.5',
  lg: 'size-2 gap-2',
  xl: 'size-3 gap-3',
};

/** Label par défaut — traduit plus tard par next-intl si nécessaire. */
const DEFAULT_ARIA_LABEL = 'Chargement…';

// ════════════════════════════════════════════════════════════════════════════
// <Spinner />
// ════════════════════════════════════════════════════════════════════════════

/**
 * Spinner circulaire (SVG inline + `animate-spin`).
 *
 * ⚠️ **Pas une icône** — SVG natif `<svg><circle/><path/></svg>` pour
 *    éviter d'importer `Loading03Icon` de hugeicons juste pour tourner
 *    un cercle. Animation via `motion-safe:animate-spin` (respecte
 *    `prefers-reduced-motion`).
 *
 * @example Inline dans un bouton
 *   ```tsx
 *   <Button disabled>
 *     <Spinner size="sm" />
 *     Connexion…
 *   </Button>
 *   ```
 *
 * @example Centré dans une zone vide
 *   ```tsx
 *   <div className="flex justify-center py-12">
 *     <Spinner size="lg" />
 *   </div>
 *   ```
 */
export function Spinner({ size = 'md', className, ariaLabel = DEFAULT_ARIA_LABEL }: SpinnerProps) {
  const { size: px, stroke } = SPINNER_DIMENSIONS[size];

  return (
    <span role="status" aria-live="polite" className="inline-flex items-center">
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn('text-primary motion-safe:animate-spin', className)}
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeOpacity={0.2}
        />
        <path
          d="M22 12a10 10 0 0 1-10 10"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
      </svg>
      <span className="sr-only">{ariaLabel}</span>
    </span>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// <LoadingDots />
// ════════════════════════════════════════════════════════════════════════════

/**
 * Trois points pulsés — variante plus « organique » qu'un spinner
 * circulaire. Adapté aux attentes courtes (< 2 s) et aux indicateurs
 * de saisie (chat, IA).
 *
 * ⚠️ **Animation en cascade** — chaque point a un `animation-delay`
 *    incrémental (0 / 150 / 300 ms) pour un effet de vague. Désactivé
 *    avec `prefers-reduced-motion` (les 3 points restent statiques et
 *    visibles).
 *
 * @example Attente courte dans une carte
 *   ```tsx
 *   {isLoading && <LoadingDots />}
 *   ```
 */
export function LoadingDots({
  size = 'md',
  className,
  ariaLabel = DEFAULT_ARIA_LABEL,
}: LoadingDotsProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center', DOTS_SIZE_CLASSES[size], className)}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="bg-primary rounded-full motion-safe:animate-pulse"
          style={{ animationDelay: `${i * 150}ms` }}
          aria-hidden="true"
        />
      ))}
      <span className="sr-only">{ariaLabel}</span>
    </span>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// <LoadingRows />
// ════════════════════════════════════════════════════════════════════════════

/**
 * Squelette de tableau — N lignes × M colonnes de rectangles pulsés.
 *
 * ⚠️ **Largeur déterministe** — chaque cellule a une largeur variant
 *    entre 60 % et 100 % basée sur `(row * cols + col) % 5` (déterministe
 *    pour éviter les hydration mismatch SSR/client). Ne PAS utiliser
 *    `Math.random()`.
 *
 * @example Fallback pendant le premier fetch d'un DataTable
 *   ```tsx
 *   {isLoading ? <LoadingRows rows={8} cols={5} /> : <DataTable rows={data} />}
 *   ```
 */
export function LoadingRows({ rows = 5, cols = 4, className }: LoadingRowsProps) {
  // Largeurs pseudo-aléatoires mais déterministes (évite hydration mismatch)
  const widths = ['w-3/5', 'w-4/5', 'w-full', 'w-2/3', 'w-3/4'];

  return (
    <div role="status" aria-live="polite" className={cn('space-y-2', className)}>
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="flex items-center gap-3 py-2">
          {Array.from({ length: cols }).map((_, col) => {
            const widthClass = widths[(row * cols + col) % widths.length];
            return (
              <div
                key={col}
                className={cn('bg-muted h-4 rounded motion-safe:animate-pulse', widthClass)}
                aria-hidden="true"
              />
            );
          })}
        </div>
      ))}
      <span className="sr-only">{DEFAULT_ARIA_LABEL}</span>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// <LoadingOverlay />
// ════════════════════════════════════════════════════════════════════════════

/**
 * Overlay plein écran — spinner centré + message optionnel + backdrop
 * semi-transparent. Bloque les interactions pendant une opération
 * critique (logout, suppression, transition de compte).
 *
 * ⚠️ **`backdrop-blur-sm`** — flou léger (4 px) sur l'arrière-plan pour
 *    signifier que l'UI est temporairement gelée. Ne PAS abuser : sur
 *    mobile bas de gamme, `backdrop-filter` peut coûter cher en GPU.
 *
 * ⚠️ **`pointer-events-auto`** — la div racine capture les clics,
 *    empêchant les interactions avec l'UI sous-jacente. Sortir de cet
 *    état EXIGE que le caller retire l'overlay du DOM (pas de bouton
 *    « annuler » ici — c'est volontaire, l'opération est atomique).
 *
 * @example Pendant un logout
 *   ```tsx
 *   {logout.isPending && <LoadingOverlay message="Déconnexion en cours…" />}
 *   ```
 */
export function LoadingOverlay({ message, size = 'xl', className }: LoadingOverlayProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'bg-background/80 pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 backdrop-blur-sm',
        className,
      )}
    >
      <Spinner size={size} ariaLabel={message ?? DEFAULT_ARIA_LABEL} />
      {message && (
        <p className="text-muted-foreground text-sm font-medium" aria-hidden="true">
          {message}
        </p>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// <Loading /> — façade unifiée
// ════════════════════════════════════════════════════════════════════════════

/**
 * Façade unifiée — délègue à `<Spinner>` ou `<LoadingDots>` selon
 * `variant`. Utile quand le variant est dynamique (prop parent).
 *
 * @example Variant piloté par le parent
 *   ```tsx
 *   <Loading variant={waitingForUser ? 'dots' : 'spinner'} label="Connexion…" />
 *   ```
 */
export function Loading({ variant = 'spinner', size = 'md', label, className }: LoadingProps) {
  if (variant === 'dots') {
    return (
      <div className={cn('inline-flex flex-col items-center gap-2', className)}>
        <LoadingDots size={size} />
        {label && (
          <p className="text-muted-foreground text-xs" aria-hidden="true">
            {label}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={cn('inline-flex flex-col items-center gap-2', className)}>
      <Spinner size={size} />
      {label && (
        <p className="text-muted-foreground text-xs" aria-hidden="true">
          {label}
        </p>
      )}
    </div>
  );
}
