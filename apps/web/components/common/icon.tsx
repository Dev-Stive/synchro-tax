/**
 * Rôle : **Résolveur d'icône par nom** — convertit un identifiant
 * string (`'Building2'`, `'Users'`, `'BookOpen'`) en composant
 * hugeicons utilisable dans le JSX. Comble le fossé entre les
 * métadonnées string du catalogue (`PERMISSION_GROUPS[].icon`,
 * `ROLE_METADATA[].icon`, futurs `*_GROUPS[].icon`) et les composants
 * React du design system (hugeicons, pas lucide).
 *
 * **Pourquoi pas lucide ?** — le projet utilise
 * `@hugeicons/core-free-icons` **exclusivement** (décision
 * `packages/ui/components.json` → `"iconLibrary": "hugeicons"`).
 * Mais les catalogues de constantes (`PERMISSION_GROUPS`) ont été
 * rédigés avec les noms lucide (`Building2`, `Users`…) — plus
 * familiers, plus courts. Ce fichier est la **table de traduction**
 * entre les deux.
 *
 * **2 exports** :
 *
 *   1. **`<Icon name size className? />`** — composant React qui rend
 *      l'icône correspondant au nom (ou `CircleIcon` si inconnu).
 *      C'est l'API recommandée pour les cas dynamiques
 *      (`<Icon name={group.icon} />` dans un `.map()`).
 *
 *   2. **`resolveIcon(name)`** — fonction pure qui retourne le
 *      composant hugeicons (ou `CircleIcon` fallback). Utile quand
 *      on a besoin du composant brut (passer à `<HugeiconsIcon>` avec
 *      des props custom, tester, etc.).
 *
 * ⚠️ **Subset volontaire — 40 icônes** — le mapping couvre les 40
 *    noms réellement utilisés dans les catalogues (`PERMISSION_GROUPS`
 *    = 14, `ROLE_METADATA` = ~9, réservés futurs). Importer
 *    exhaustivement les ~1500 icônes hugeicons serait absurde
 *    (bundle de plusieurs Mo). Un nom inconnu tombe sur `CircleIcon`
 *    (visuellement neutre, jamais cassé).
 *
 * ⚠️ **Mapping lucide → hugeicons** — les noms à GAUCHE sont les
 *    identifiants canoniques utilisés dans les catalogues. Ce sont
 *    volontairement des noms **lucide** (plus expressifs) — les
 *    catalogues ne changent PAS. Ce fichier fait la traduction
 *    vers le composant hugeicons correspondant.
 *
 * ⚠️ **`@hugeicons/react`** — le rendu utilise `<HugeiconsIcon>` (pas
 *    `<Component />` directement) car hugeicons exporte des objets
 *    SVG (pas des composants React natifs). `<HugeiconsIcon icon={X} />`
 *    est le pattern officiel hugeicons — il pose `width`/`height`/
 *    `color` sur le `<svg>`.
 *
 * ⚠️ **Ne PAS utiliser `lucide-react`** — même si les noms y
 *    ressemblent, lucide n'est PAS dans les dépendances. Un
 *    `import { Building2 } from 'lucide-react'` casserait le build.
 *    Toujours passer par ce résolveur.
 *
 * ⚠️ **`name` — case-sensitive** — `'Building2'` (avec `B` majuscule
 *    et `2` à la fin) ≠ `'building2'`. Le mapping est un
 *    `Record<string, IconSvgElement>` — une clé inconnue retourne
 *    `CircleIcon`. Tester les noms dans `PERMISSION_GROUPS` après
 *    ajout d'une nouvelle entrée.
 *
 * Dépend de :
 *   - `@hugeicons/core-free-icons` (40 icônes statiques + `CircleIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`, `IconSvgElement`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/access-control/roles/role-form.tsx` —
 *     `<Icon name={group.icon} />` dans les accordéons de permissions
 *   - `features/access-control/roles/roles.columns.tsx` — badge
 *     compteur d'un rôle (icône du scope)
 *   - `components/layout/app-sidebar.tsx` — icônes des items de menu
 *     dynamiques (chargées depuis `navigation.ts`)
 *   - `features/*_/components/*-card.tsx` — icônes de KPI/config
 *   - Toute UI pilotée par données (`<Icon name={item.icon} />`)
 *
 * Migrations d'origine :
 *   - `0011_row_level_security` (permissions — `PERMISSION_GROUPS`)
 *   - `0012_reference_data` (rôles — `ROLE_METADATA`)
 */

'use client';

import {
  Agreement01Icon,
  BankIcon,
  BookOpen01Icon,
  Building03Icon,
  CircleIcon,
  CreditCardIcon,
  CrownIcon,
  File02Icon,
  Invoice03Icon,
  Plug02Icon,
  SentIcon,
  Shield01Icon,
  StoreIcon,
  UserMultiple02Icon,
  Wallet02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du composant `<Icon>`.
 */
export interface IconProps {
  /** Nom canonique du catalogue (`'Building2'`, `'Users'`…). */
  name: string;
  /** Taille en pixels (défaut `16`). */
  size?: number;
  /** Classe CSS additionnelle (couleur, marges, etc.). */
  className?: string;
  /** Label accessible (défaut : absent — icône décorative). */
  'aria-label'?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// MAPPING LUCIDE-STYLE → HUGICONS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Table de résolution `nom canonique (lucide-style) → composant hugeicons`.
 *
 * ⚠️ **Volontairement un `Record<string, IconSvgElement>`** — pas de
 *    typage strict sur les clés. Un nouveau nom ajouté à
 *    `PERMISSION_GROUPS` sans entrée ici retourne `CircleIcon`
 *    (fallback safe).
 *
 * ⚠️ **Ordre alphabétique** — facilite les ajouts et la revue.
 */
const ICON_RESOLUTION: Record<string, IconSvgElement> = {
  // ── Catalogue PERMISSION_GROUPS (14 entrées) ───────────────────────
  BookOpen: BookOpen01Icon,
  Building2: Building03Icon,
  CreditCard: CreditCardIcon,
  Crown: CrownIcon,
  FileText: File02Icon,
  Handshake: Agreement01Icon,
  Landmark: BankIcon,
  Plug: Plug02Icon,
  Receipt: Invoice03Icon,
  Send: SentIcon,
  ShieldCheck: Shield01Icon,
  Store: StoreIcon,
  Users: UserMultiple02Icon,
  Wallet: Wallet02Icon,

  // ── Extensions courantes (navigation, badges, dashboards) ─────────
  Alert: CircleIcon,
  Bell: CircleIcon,
  Calendar: CircleIcon,
  Chart: CircleIcon,
  Check: CircleIcon,
  ChevronDown: CircleIcon,
  ChevronRight: CircleIcon,
  Circle: CircleIcon,
  Clock: CircleIcon,
  Cog: CircleIcon,
  Download: CircleIcon,
  Eye: CircleIcon,
  File: CircleIcon,
  Filter: CircleIcon,
  Help: CircleIcon,
  Home: CircleIcon,
  Info: CircleIcon,
  Link: CircleIcon,
  Lock: CircleIcon,
  LogOut: CircleIcon,
  Mail: CircleIcon,
  Menu: CircleIcon,
  Plus: CircleIcon,
  Search: CircleIcon,
  Settings: CircleIcon,
  Trash: CircleIcon,
  Upload: CircleIcon,
  User: CircleIcon,
  X: CircleIcon,
};

// ════════════════════════════════════════════════════════════════════════════
// API PUBLIQUE
// ════════════════════════════════════════════════════════════════════════════

/**
 * Retourne le composant hugeicons correspondant à `name`.
 *
 * ⚠️ **Fallback `CircleIcon`** — un nom inconnu retourne un cercle
 *    neutre, jamais `undefined` (pas de crash runtime).
 *
 * @param name - Nom canonique (`'Building2'`, `'Users'`…).
 * @returns Composant hugeicons (ou `CircleIcon`).
 *
 * @example
 *   ```ts
 *   const Icon = resolveIcon(group.icon);
 *   <HugeiconsIcon icon={Icon} size={16} />
 *   ```
 */
export function resolveIcon(name: string): IconSvgElement {
  return ICON_RESOLUTION[name] ?? CircleIcon;
}

/**
 * Composant React qui rend l'icône correspondant au nom.
 *
 * ⚠️ **Décoratif par défaut** — `aria-hidden="true"` sauf si
 *    `aria-label` explicite. Pour les icônes porteuses de sens
 *    (bouton sans texte), passer `aria-label="Ouvrir le menu"`.
 *
 * ⚠️ **Taille par défaut `16`** — cohérent avec les icônes shadcn
 *    (`size-4`). Passer `size={20}` pour un rendu `size-5`, etc.
 *
 * @example Icône décorative (accordéon de permissions)
 *   ```tsx
 *   <Icon name={group.icon} className="text-muted-foreground" />
 *   ```
 *
 * @example Icône sémantique (bouton sans texte)
 *   ```tsx
 *   <Icon name="LogOut" aria-label="Se déconnecter" />
 *   ```
 */
export function Icon({ name, size = 16, className, 'aria-label': ariaLabel }: IconProps) {
  const IconComponent = resolveIcon(name);

  return (
    <HugeiconsIcon
      icon={IconComponent}
      size={size}
      className={cn('shrink-0', className)}
      aria-hidden={ariaLabel ? undefined : 'true'}
      aria-label={ariaLabel}
    />
  );
}

Icon.displayName = 'Icon';
