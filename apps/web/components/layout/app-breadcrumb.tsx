/**
 * Rôle : **Fil d'Ariane dynamique** — génère la hiérarchie de navigation
 * à partir du `pathname` courant (via `usePathname()` de next-intl,
 * locale-stripped). Traduit les segments connus (`dashboard`,
 * `invoices`, `profile`…) via next-intl, raccourcit les UUIDs,
 * **résout le nom d'organisation** depuis `useAuth().session.organizations`
 * (`/o/:orgId/...` → nom réel au lieu de l'UUID), et collapse les
 * chemins longs (>4 niveaux) avec `<BreadcrumbEllipsis>` (dropdown des
 * segments masqués).
 *
 * **2 variants** :
 *
 *   1. **`variant="default"`** — texte `text-sm`, séparateur
 *      `ChevronRight` `size-3.5`, items `h-9` (aligné sur les
 *      breadcrumbs shadcn standards). Usage : `app-header` desktop.
 *
 *   2. **`variant="compact"`** — texte `text-xs`, séparateur `size-3`,
 *      items `h-8`. Usage : topbars denses, pages avec sidebar
 *      réduite, mobile.
 *
 * **Segments intelligents** :
 *
 *   - `/o` **fusionné avec `:orgId`** — au lieu d'afficher
 *     « O / abc12345-… / dashboard », affiche « Acme Distribution /
 *     Tableau de bord ». Le nom vient de `session.organizations.find(
 *     o => o.id === orgId)?.displayName`, fallback tronqué à
 *     8+6 chars si l'org n'est pas chargée (edge case : lien externe
 *     vers une org inconnue).
 *   - **UUIDs auto-tronqués** — un segment qui matche
 *     `/^[0-9a-f]{8}-/` est affiché `abc12345…` (premiers 8 chars).
 *     Le `title` HTML porte l'UUID complet (hover = info complète).
 *   - **Segments connus traduits** — `dashboard` → « Tableau de
 *     bord », `invoices` → « Facturation », etc. via les clés
 *     `navigation.*` de next-intl. Un segment inconnu est
 *     title-casé (`mon-profil` → « Mon Profil »).
 *   - **`/me` traduit** — « Mon espace ». **`/platform`** →
 *     « Plateforme ».
 *
 * ⚠️ **Collapse au-delà de `maxItems` (défaut 4)** — la majorité des
 *    paths font 2-4 niveaux (`/o/:id/dashboard` = 2, `/o/:id/invoices
 *    /:invoiceId` = 3). Au-delà, collapse : premier + ellipsis +
 *    avant-dernier + dernier. L'ellipsis ouvre un `<DropdownMenu>`
 *    avec les segments masqués cliquables. Jamais de breadcrumb
 *    sur 2 lignes.
 *
 * ⚠️ **Le dernier segment est `<BreadcrumbPage>`** (non-cliquable,
 *    `aria-current="page"`). Les précédents sont des
 *    `<BreadcrumbLink>` avec `href`. Le composant n'affiche JAMAIS
 *    de lien sur le dernier segment (règle a11y : un lien vers la
 *    page courante est du bruit).
 *
 * ⚠️ **Le premier item (Home) est toujours visible** — icône
 *    `Home01Icon` + label sr-only « Accueil », lien vers `/`. Il
 *    n'est PAS compté dans `maxItems` (qui s'applique aux segments
 *    de profondeur). Un path racine `/` affiche UNIQUEMENT Home
 *    (pas de breadcrumb vide).
 *
 * ⚠️ **SSR-safe** — `usePathname()` retourne la route courante au
 *    rendu serveur (pas de mismatch). `useAuth()` retourne la
 *    session initiale passée par le Server Component parent (via
 *    `<AppProviders initialSession={...}>`). Aucun `window` /
 *    `document`.
 *
 * ⚠️ **Pas de `useMemo` sur `buildCrumbs`** — la fonction est
 *    pure et déterministe (mêmes entrées = mêmes sorties), mais
 *    `useAuth().session` change d'identité à chaque render (cache
 *    non memoïzé). Mémoïser sur `pathname` + `session?.user.id`
 *    est possible mais l'économie est négligeable (N segments
 *    petits). La simplicité prime.
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`, `usePathname`)
 *   - `@/providers/auth-provider` (`useAuth`)
 *   - `@workspace/ui/components/breadcrumb` (`Breadcrumb`,
 *     `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`,
 *     `BreadcrumbPage`, `BreadcrumbSeparator`,
 *     `BreadcrumbEllipsis`)
 *   - `@workspace/ui/components/dropdown-menu` (`DropdownMenu`,
 *     `DropdownMenuContent`, `DropdownMenuItem`,
 *     `DropdownMenuTrigger`)
 *   - `@workspace/ui/components/button` (`Button` — trigger
 *     ellipsis)
 *   - `@hugeicons/core-free-icons` (`Home01Icon`,
 *     `ChevronRightIcon`, `MoreHorizontalIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-header.tsx` — `<AppBreadcrumb />`
 *     (desktop)
 *   - `app/[locale]/(app)/o/[organizationId]/layout.tsx` — wrap
 *     page header
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import { useTranslations } from 'next-intl';

import { ChevronRightIcon, Home01Icon, MoreHorizontalIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@workspace/ui/components/breadcrumb';
import { Button } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { Link, usePathname } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variante visuelle du fil d'Ariane.
 */
export type AppBreadcrumbVariant = 'default' | 'compact';

/**
 * Props du `<AppBreadcrumb>`.
 */
export interface AppBreadcrumbProps {
  /**
   * Variante visuelle (défaut `'default'`).
   */
  variant?: AppBreadcrumbVariant;

  /**
   * Nombre maximum de segments (de profondeur) avant collapse
   * avec ellipsis. Défaut `4`. Home n'est pas compté.
   */
  maxItems?: number;

  /**
   * Classe CSS additionnelle sur le conteneur racine.
   */
  className?: string;
}

/**
 * Segment interne résolu (après parsing + traduction).
 */
interface CrumbSegment {
  /** Clé React stable (index ou id). */
  key: string;
  /** Label affiché (traduit ou tronqué). */
  label: string;
  /** Destination (undefined = non cliquable = dernier segment). */
  href?: string;
  /** `true` pour le segment courant (dernier). */
  isCurrent: boolean;
  /** `true` si l'ID a été tronqué (tooltip avec l'UUID complet). */
  fullTitle?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Détecte un UUID (ou tout ID hex long) dans un segment.
 * `abc12345-6789-…` ou `abc123456789…`.
 */
const UUID_PATTERN = /^[0-9a-f]{8}-/i;

/**
 * Tronque un ID long en `8 chars…`. Retourne le segment brut si
 * court (<12 chars — déjà lisible, pas la peine de tronquer).
 */
function truncateId(id: string): string {
  if (id.length <= 12) return id;
  return `${id.slice(0, 8)}…`;
}

/**
 * Transforme un segment arbitraire en label lisible.
 * `mon-profil` → `Mon Profil`, `INVOICES` → `Invoices`.
 */
function titleCase(segment: string): string {
  return segment
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Fil d'Ariane — URL → hiérarchie de navigation cliquable.
 *
 * @example Header desktop (variant default)
 *   ```tsx
 *   <AppBreadcrumb />
 *   // /o/abc/invoices/xyz → Home / Acme Distribution / Facturation / xyz…
 *   ```
 *
 * @example Topbar dense (variant compact)
 *   ```tsx
 *   <AppBreadcrumb variant="compact" maxItems={3} />
 *   ```
 */
export function AppBreadcrumb({
  variant = 'default',
  maxItems = 4,
  className,
}: AppBreadcrumbProps) {
  const pathname = usePathname();
  const { session } = useAuth();
  const t = useTranslations('navigation');

  const isCompact = variant === 'compact';

  // ── Parsing du pathname ──────────────────────────────────────────
  const rawSegments = pathname.split('/').filter(Boolean);

  // ── Extraction du nom d'org depuis la session ────────────────────
  const orgNameById = new Map<string, string>();
  for (const org of session?.organizations ?? []) {
    orgNameById.set(org.id, org.displayName);
  }

  // ── Construction des segments (avec fusion /o/:id) ──────────────
  const segments: CrumbSegment[] = [];
  for (let i = 0; i < rawSegments.length; i++) {
    const seg = rawSegments[i]!;
    const href = '/' + rawSegments.slice(0, i + 1).join('/');
    const isLast = i === rawSegments.length - 1;

    // Cas spécial : `/o/:orgId` → fusionné en 1 segment « nom d'org »
    if (seg === 'o' && i + 1 < rawSegments.length) {
      const orgId = rawSegments[i + 1]!;
      const orgName = orgNameById.get(orgId) ?? truncateId(orgId);
      segments.push({
        key: `o-${orgId}`,
        label: orgName,
        href: `/o/${orgId}/dashboard`,
        isCurrent: false,
        fullTitle: orgNameById.has(orgId) ? undefined : orgId,
      });
      i++; // skip orgId
      continue;
    }

    // Cas : UUID → tronqué
    const isUuid = UUID_PATTERN.test(seg);
    const label = isUuid ? truncateId(seg) : translateSegment(seg, t);

    segments.push({
      key: `${seg}-${i}`,
      label,
      href: isLast ? undefined : href,
      isCurrent: isLast,
      fullTitle: isUuid ? seg : undefined,
    });
  }

  // ── Sizing par variant ───────────────────────────────────────────
  const itemClass = isCompact ? 'text-xs' : 'text-sm';
  const homeClass = isCompact ? 'size-3.5' : 'size-4';

  // ── Path racine — rendu minimal (Home uniquement) ───────────────
  if (segments.length === 0) {
    return (
      <Breadcrumb className={cn(className)}>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink
              render={<Link href="/" aria-label="Accueil" className="flex items-center" />}
            >
              <HugeiconsIcon icon={Home01Icon} className={homeClass} aria-hidden />
            </BreadcrumbLink>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    );
  }

  // ── Collapse si segments > maxItems ─────────────────────────────
  const needsCollapse = segments.length > maxItems;
  let displayed: CrumbSegment[];
  let hidden: CrumbSegment[];

  if (needsCollapse) {
    // Garde : premier + (hidden) + 2 derniers
    const tail = segments.slice(-2);
    hidden = segments.slice(1, -2);
    displayed = [segments[0]!, ...tail];
  } else {
    displayed = segments;
    hidden = [];
  }

  return (
    <Breadcrumb className={cn(className)}>
      <BreadcrumbList>
        {/* ── Home ──────────────────────────────────────────────── */}
        <BreadcrumbItem>
          <BreadcrumbLink
            render={<Link href="/" aria-label="Accueil" className="flex items-center" />}
          >
            <HugeiconsIcon icon={Home01Icon} className={homeClass} aria-hidden />
          </BreadcrumbLink>
        </BreadcrumbItem>

        {/* ── Segments affichés ─────────────────────────────────── */}
        {displayed.map((crumb, idx) => {
          const showEllipsisAfter = needsCollapse && idx === 0 && hidden.length > 0;

          return (
            <span key={crumb.key} className="contents">
              <BreadcrumbSeparator>
                <HugeiconsIcon
                  icon={ChevronRightIcon}
                  className={isCompact ? 'size-3' : 'size-3.5'}
                  aria-hidden
                />
              </BreadcrumbSeparator>

              {showEllipsisAfter && (
                <>
                  <BreadcrumbItem>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="size-7"
                            aria-label="Voir les segments masqués"
                          />
                        }
                      >
                        <BreadcrumbEllipsis className="size-3.5" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="min-w-48">
                        {hidden.map((h) => (
                          <DropdownMenuItem
                            key={h.key}
                            render={<Link href={h.href ?? '/'} />}
                            className="cursor-pointer text-sm"
                          >
                            {h.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </BreadcrumbItem>
                </>
              )}

              <BreadcrumbItem>
                {crumb.isCurrent ? (
                  <BreadcrumbPage className={cn('font-medium', itemClass)} title={crumb.fullTitle}>
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink
                    render={
                      <Link
                        href={crumb.href ?? '/'}
                        className={cn(
                          'hover:text-foreground cursor-pointer transition-colors',
                          itemClass,
                        )}
                        title={crumb.fullTitle}
                      />
                    }
                  >
                    {crumb.label}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </span>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

AppBreadcrumb.displayName = 'AppBreadcrumb';

// ════════════════════════════════════════════════════════════════════════════
// TRADUCTION DES SEGMENTS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Traduit un segment de path en label lisible via `navigation.*`.
 * Fallback : titleCase(segment).
 *
 * @internal
 */
function translateSegment(segment: string, t: ReturnType<typeof useTranslations>): string {
  const fallbacks: Record<string, string> = {
    me: 'Mon espace',
    platform: 'Plateforme',
    dashboard: 'Tableau de bord',
    invoices: 'Facturation',
    profile: 'Mon profil',
    sessions: 'Sessions',
    devices: 'Appareils',
    preferences: 'Préférences',
    security: 'Sécurité',
    organizations: 'Organisations',
    marketplace: 'Marketplace',
    audit: 'Audit',
    settings: 'Paramètres',
    members: 'Membres',
    users: 'Utilisateurs',
    roles: 'Rôles',
    permissions: 'Permissions',
    support: 'Support',
    about: 'À propos',
    features: 'Fonctionnalités',
    login: 'Connexion',
    register: 'Inscription',
    'password-reset': 'Réinitialiser le mot de passe',
    'verify-contact': 'Vérification',
    mfa: 'Double authentification',
    new: 'Nouveau',
    edit: 'Modifier',
    create: 'Créer',
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (t as any).has(segment)
      ? (t as any)(segment)
      : (fallbacks[segment] ?? titleCase(segment));
  } catch {
    return fallbacks[segment] ?? titleCase(segment);
  }
}
