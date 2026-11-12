/**
 * Rôle : **Sélecteur d'organisation** — style Supabase : déclencheur
 * (logo + nom + plan/kind) qui ouvre un `<DropdownMenu>` groupé par
 * type d'appartenance (Espaces de travail / Espaces clients),
 * chacun listant les orgs accessibles avec avatar + nom + slug +
 * badge kind + checkmark « active ». Termine par un item
 * « Créer une organisation ».
 *
 * **2 contextes d'usage** (`context`) :
 *
 *   1. **`context="sidebar"`** — déclencheur pleine largeur dans
 *      une sidebar. Caché en mobile
 *      (le Sheet gère). Détecte `useSidebar().isMobile` pour
 *      `side="bottom"` (mobile) vs `side="right"` (desktop).
 *
 *   2. **`context="header"`** — déclencheur compact dans un header
 *      (`Button variant="outline"`). Toujours visible (desktop +
 *      mobile). `side="bottom"` par défaut.
 *
 * **2 variants visuels** (`variant`) :
 *
 *   1. **`variant="default"`** — trigger avec avatar + nom + kind
 *      badge + chevron (Supabase `OrgSwitcher` style). Largeur
 *      automatique.
 *
 *   2. **`variant="minimal"`** — trigger avec avatar seul (densité
 *      max). Tooltip natif (`title`) porte le nom.
 *
 * **Groupes de navigation** (basés sur `MyOrganizationItemDto.kind`) :
 *
 *   - **`staff`** → « Espaces de travail » — `/o/:id/dashboard`.
 *   - **`customer` / `supplier`** → « Espaces clients » — `/o/:id/dashboard`
 *     pour l'instant (`/portal/:slug` prévu, voir
 *     `getOrgHref` prop pour personnaliser).
 *
 * ⚠️ **Détection « org active »** — pas de `session.currentOrganizationId`
 *    dans le contrat actuel. Le composant détecte l'org active depuis
 *    `usePathname()` : si le pathname matche `/o/:orgId/...`, cette
 *    org est marquée `active` (checkmark). Si aucun match (page
 *    `/me/*`, `/admin/*`, `/marketplace`…), aucune org n'est
 *    active (aucun checkmark).
 *
 * ⚠️ **Avatars — fallback initials** — `MyOrganizationItemDto` ne
 *    porte PAS de `logoUrl` dans le contrat actuel. Le composant
 *    utilise :
 *      1. `getLogoUrl?.(org)` si fourni (le caller branche le
 *         vrai `PublicOrganizationLookup.logoUrl` quand il l'a
 *         fetché) ;
 *      2. `(org as { logoUrl?: string | null }).logoUrl` en
 *         auto-détection (si le DTO est étendu un jour) ;
 *      3. `AvatarFallback` avec les 2 premières initiales du
 *         `displayName` sur fond `bg-sidebar-primary`.
 *
 * ⚠️ **Cover image (Supabase style)** — le header du dropdown peut
 *    afficher une cover (`<div className="h-16 bg-gradient-...">`)
 *    si `getCoverUrl?.(org)` retourne une URL. Sinon, gradient
 *    décoratif basé sur le `slug` (déterministe, pas de random).
 *
 * ⚠️ **Navigation (`href`)** — par défaut, chaque item navigue
 *    vers `/o/:id/dashboard` (staff et customer/supplier — un
 *    `/portal/:slug` est prévu mais pas encore construit). Le
 *    caller peut surcharger via `getOrgHref?.(org)`.
 *
 * ⚠️ **`onOrgSelect` optionnel** — si fourni, appelé AVANT la
 *    navigation. Utile pour tracker (`posthog.capture`) ou fermer
 *    un Sheet parent.
 *
 * ⚠️ **« Créer une organisation »** — lien vers
 *    `/dashboard/new`. Visible uniquement si
 *    `showCreateButton` (défaut `true`). Positionné sous un
 *    séparateur, style discret (`text-muted-foreground`).
 *
 * ⚠️ **Contextes (`context`)** — le composant ne lit PAS
 *    En `context="sidebar"`, le caller peut l'envelopper dans les
 *    composants de menu de sa sidebar.
 *
 * ⚠️ **Types contrats** — `MyOrganizationItemDto` de
 *    `@guc/contracts` (`{ id, slug, displayName, kind, ... }`).
 *    Aucun type dupliqué.
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`, `usePathname`)
 *   - `@/providers/auth-provider` (`useAuth`)
 *   - `@workspace/contracts` (`MyOrganizationItemDto`,
 *     `MyOrganizationItemDtoKind`)
 *   - `@workspace/ui/components/avatar` (`Avatar`, `AvatarFallback`,
 *     `AvatarImage`)
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@workspace/ui/components/dropdown-menu` (`DropdownMenu`,
 *     `DropdownMenuContent`, `DropdownMenuGroup`, `DropdownMenuItem`,
 *     `DropdownMenuLabel`, `DropdownMenuSeparator`,
 *     `DropdownMenuTrigger`)
 *   - `@hugeicons/core-free-icons` (`ChevronsDownIcon`,
 *     `PlusSignIcon`, `Building03Icon`, `UserGroupIcon`,
 *     `CheckmarkIcon`, `Store01Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-sidebar.tsx` (top) —
 *     `<OrganizationSwitcher context="sidebar" />`
 *   - `components/layout/app-header.tsx` —
 *     `<OrganizationSwitcher context="header" />`
 *
 * Migrations d'origine :
 *   - `0024_organization_marketplace` (`v_public_organizations`)
 *   - `0003_organizations_access` (memberships)
 */

'use client';

import { useMemo, useState, type MouseEvent } from 'react';
import { useTranslations } from 'next-intl';

import type { MyOrganizationItemDto, MyOrganizationItemDtoKind } from '@workspace/contracts';

import {
  Building03Icon,
  CheckIcon,
  ChevronsDownIcon,
  PlusSignIcon,
  Store01Icon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { getErrorMessage, toApiError } from '@/lib/api/errors';
import { setCurrentSessionOrganization } from '@/features/me/organizations/client-api';
import { organizationPath } from '@/lib/utils/organization-path';
import { dashboardPaths } from '@/lib/constants/routes';
import { Avatar, AvatarFallback, AvatarImage } from '@workspace/ui/components/avatar';
import { buttonVariants } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { cn } from '@workspace/ui/lib/utils';
import { useIsMobile } from '@/lib/hooks/use-media-query';
import { toast } from '@workspace/ui/components/toast';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Contexte d'affichage — détermine le style du trigger.
 */
export type OrgSwitcherContext = 'sidebar' | 'header';

/**
 * Variante visuelle du trigger.
 */
export type OrgSwitcherVariant = 'default' | 'minimal';

/**
 * Props du `<OrganizationSwitcher>`.
 */
export interface OrganizationSwitcherProps {
  /**
   * Contexte d'usage (défaut `'header'`). En `'sidebar'`, utilise
   * `SidebarMenuButton` + `useSidebar()`. En `'header'`, utilise
   * `Button` standard.
   */
  context?: OrgSwitcherContext;

  /**
   * Variante visuelle (défaut `'default'`).
   */
  variant?: OrgSwitcherVariant;

  /**
   * Callback avant navigation — utile pour tracker ou fermer un
   * Sheet. N'affecte PAS la navigation (qui passe par `<Link>`).
   */
  onOrgSelect?: (org: MyOrganizationItemDto) => void;

  /**
   * Mapper optionnel `org → logoUrl`. Si fourni, utilisé pour
   * `<AvatarImage>`. Fallback : auto-détection sur
   * `(org as { logoUrl?: string | null }).logoUrl`, sinon initials.
   */
  getLogoUrl?: (org: MyOrganizationItemDto) => string | null;

  /**
   * Mapper optionnel `org → coverUrl`. Si fourni, affiché comme
   * image de fond dans le header du dropdown. Fallback : gradient
   * décoratif déterministe (basé sur `org.slug`).
   */
  getCoverUrl?: (org: MyOrganizationItemDto) => string | null;

  /**
   * Mapper optionnel `org → href`. Par défaut
   * `/o/:id/dashboard`. Utile pour router les orgs customer vers
   * `/portal/:slug` quand cette route existera.
   */
  getOrgHref?: (org: MyOrganizationItemDto) => string;

  /**
   * Afficher l'item « Créer une organisation » (défaut `true`).
   */
  showCreateButton?: boolean;

  /**
   * Classe CSS additionnelle sur le trigger.
   */
  className?: string;

  /**
   * Classe CSS additionnelle sur le `<DropdownMenuContent>`.
   */
  contentClassName?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Libellés par `kind`.
 */
const KIND_LABEL: Record<MyOrganizationItemDtoKind, string> = {
  staff: 'Espace de travail',
  customer: 'Espace client',
  supplier: 'Espace fournisseur',
};

/**
 * Icône par `kind`.
 */
const KIND_ICON = {
  staff: Building03Icon,
  customer: UserGroupIcon,
  supplier: Store01Icon,
} as const;

/**
 * Palette de gradients par `kind` (utilisée comme fallback cover).
 * Déterministe (pas de random).
 */
const KIND_GRADIENT: Record<MyOrganizationItemDtoKind, string> = {
  staff: 'bg-gradient-to-r from-primary/20 via-primary/10 to-secondary',
  customer: 'bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-secondary',
  supplier: 'bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-secondary',
};

// ════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Initiales depuis `displayName` (2 chars max).
 */
function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

/**
 * Extrait l'orgId courant depuis le pathname (si `/o/:orgId/...`).
 */
function extractOrgIdFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/o\/([^/]+)/);
  return match ? match[1]! : null;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sélecteur d'organisation — style Supabase.
 *
 * @example Sidebar top (dans <SidebarMenu>)
 *   ```tsx
 *   <SidebarMenu>
 *     <SidebarMenuItem>
 *       <OrganizationSwitcher context="sidebar" />
 *     </SidebarMenuItem>
 *   </SidebarMenu>
 *   ```
 *
 * @example Header (compact)
 *   ```tsx
 *   <OrganizationSwitcher context="header" variant="minimal" />
 *   ```
 */
export function OrganizationSwitcher({
  context = 'header',
  variant = 'default',
  onOrgSelect,
  getLogoUrl,
  getCoverUrl,
  getOrgHref,
  showCreateButton = true,
  className,
  contentClassName,
}: OrganizationSwitcherProps) {
  const { session, setSession } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations('organizations');
  const isMinimal = variant === 'minimal';
  const isSidebar = context === 'sidebar';

  // ── Détection mobile (sidebar uniquement) ────────────────────────
  const isMobile = useIsMobile();

  // ── Orgs depuis la session ───────────────────────────────────────
  const orgs = session?.organizations ?? [];

  const portalOrganizationId = pathname.startsWith('/portal/')
    ? orgs.find((organization) => organization.slug === pathname.split('/')[2])?.id
    : undefined;
  const currentOrgId =
    extractOrgIdFromPathname(pathname) ??
    portalOrganizationId ??
    session?.currentOrganizationId ??
    undefined;
  const [savingOrganizationId, setSavingOrganizationId] = useState<string | null>(null);

  // ── Groupes par kind ─────────────────────────────────────────────
  const { staffOrgs, clientOrgs, activeOrg } = useMemo(() => {
    const staff: MyOrganizationItemDto[] = [];
    const client: MyOrganizationItemDto[] = [];
    let active: MyOrganizationItemDto | undefined;

    for (const org of orgs) {
      if (org.kind === 'staff') staff.push(org);
      else client.push(org);
      if (currentOrgId && org.id === currentOrgId) active = org;
    }
    return { staffOrgs: staff, clientOrgs: client, activeOrg: active };
  }, [orgs, currentOrgId]);

  // ── Résolution logoUrl (prop > auto-detect > null) ────────────────
  const resolveLogoUrl = (org: MyOrganizationItemDto): string | null => {
    if (getLogoUrl) return getLogoUrl(org);
    const maybe = org as { logoUrl?: string | null };
    return maybe.logoUrl ?? null;
  };

  // ── Résolution href ──────────────────────────────────────────────
  const resolveHref = (org: MyOrganizationItemDto): string =>
    getOrgHref ? getOrgHref(org) : organizationPath(org);

  const selectOrganization = async (
    event: MouseEvent<HTMLAnchorElement>,
    organization: MyOrganizationItemDto,
  ) => {
    event.preventDefault();
    if (savingOrganizationId) return;

    setSavingOrganizationId(organization.id);
    try {
      const updatedSession = await setCurrentSessionOrganization(organization.id);
      if (session) {
        setSession({ ...session, currentOrganizationId: updatedSession.organizationId });
      }
      onOrgSelect?.(organization);
      router.push(resolveHref(organization));
    } catch (error) {
      toast.add({
        type: 'error',
        description: getErrorMessage(toApiError(error)),
      });
    } finally {
      setSavingOrganizationId(null);
    }
  };

  // ── Fallback si aucune org ──────────────────────────────────────
  if (orgs.length === 0) {
    return (
      <Link
        href={dashboardPaths.newOrganization}
        className={buttonVariants({
          variant: 'outline',
          className: cn('w-full justify-start gap-2 text-sm', className),
        })}
      >
        <HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden />
        Créer une organisation
      </Link>
    );
  }

  // ── Trigger ─────────────────────────────────────────────────────
  const triggerInner = (
    <>
      <Avatar className={isSidebar ? 'size-10' : 'size-9'}>
        {resolveLogoUrl(activeOrg ?? staffOrgs[0] ?? clientOrgs[0]!) ? (
          <AvatarImage
            src={resolveLogoUrl(activeOrg ?? staffOrgs[0] ?? clientOrgs[0]!)!}
            alt={activeOrg?.displayName ?? 'Organisation'}
          />
        ) : (
          <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-xs font-bold">
            {getInitials(
              activeOrg?.displayName ??
                staffOrgs[0]?.displayName ??
                clientOrgs[0]?.displayName ??
                'O',
            )}
          </AvatarFallback>
        )}
      </Avatar>
      {!isMinimal && (
        <div className="grid min-w-0 flex-1 text-left leading-tight">
          <span className="truncate text-base font-semibold">
            {activeOrg?.displayName ??
              staffOrgs[0]?.displayName ??
              clientOrgs[0]?.displayName ??
              'Organisation'}
          </span>
          {activeOrg && (
            <span className="text-muted-foreground truncate text-sm">
              {KIND_ICON[activeOrg.kind]}
              {KIND_LABEL[activeOrg.kind]}
            </span>
          )}
        </div>
      )}
      {!isMinimal && (
        <HugeiconsIcon
          icon={ChevronsDownIcon}
          className="text-muted-foreground ml-auto size-4 shrink-0"
          aria-hidden
        />
      )}
    </>
  );

  // ── Trigger selon contexte ─────────────────────────────────────
  const triggerClassName = isSidebar
    ? buttonVariants({
        variant: 'ghost',
        className: cn(
          'data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground h-14 w-full justify-start gap-2',
          className,
        ),
      })
    : buttonVariants({
        variant: 'outline',
        className: cn(isMinimal ? 'size-10 p-0' : 'h-12 gap-2 px-3 text-sm font-medium', className),
      });

  // ══════════════════════════════════════════════════════════════════
  // RENDER ITEM
  // ══════════════════════════════════════════════════════════════════
  const renderOrg = (org: MyOrganizationItemDto) => {
    const isActive = org.id === currentOrgId;
    const logoUrl = resolveLogoUrl(org);
    return (
      <DropdownMenuItem
        key={`${org.id}-${org.kind}`}
        disabled={savingOrganizationId !== null}
        render={
          <Link href={resolveHref(org)} onClick={(event) => void selectOrganization(event, org)} />
        }
        className="gap-3 p-3 text-base"
      >
        <Avatar className="size-9">
          {logoUrl ? (
            <AvatarImage src={logoUrl} alt={org.displayName} />
          ) : (
            <AvatarFallback className="bg-secondary text-secondary-foreground text-xs font-bold">
              {getInitials(org.displayName)}
            </AvatarFallback>
          )}
        </Avatar>
        <div className="grid min-w-0 flex-1 leading-tight">
          <span className="truncate text-base font-medium">{org.displayName}</span>
          <span className="text-muted-foreground truncate text-xs">{org.slug}</span>
        </div>
        {isActive && (
          <HugeiconsIcon icon={CheckIcon} className="text-primary size-4 shrink-0" aria-hidden />
        )}
      </DropdownMenuItem>
    );
  };

  // ══════════════════════════════════════════════════════════════════
  // RENDU FINAL
  // ══════════════════════════════════════════════════════════════════
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        type="button"
        className={triggerClassName}
        title={isMinimal ? (activeOrg?.displayName ?? 'Organisation') : undefined}
        aria-label={isMinimal ? `Organisation : ${activeOrg?.displayName ?? 'aucune'}` : undefined}
      >
        {triggerInner}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={isSidebar && !isMobile ? 'right' : 'bottom'}
        align="start"
        sideOffset={6}
        className={cn('w-72 rounded-lg p-2', contentClassName)}
      >
        {/* ── Header du dropdown (cover + org active) ──────────── */}
        {activeOrg && (
          <>
            <div className="relative overflow-hidden rounded-md">
              {/* Cover — image ou gradient */}
              <div
                className={cn('h-16 w-full', KIND_GRADIENT[activeOrg.kind])}
                style={
                  (getCoverUrl?.(activeOrg) ?? (activeOrg as { coverUrl?: string | null }).coverUrl)
                    ? {
                        backgroundImage: `url(${getCoverUrl?.(activeOrg) ?? (activeOrg as { coverUrl?: string | null }).coverUrl})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }
                    : undefined
                }
                aria-hidden
              />
              <div className="-mt-6 ml-3 flex items-end gap-3">
                <Avatar className="border-background size-12 border-2">
                  {resolveLogoUrl(activeOrg) ? (
                    <AvatarImage src={resolveLogoUrl(activeOrg)!} alt={activeOrg.displayName} />
                  ) : (
                    <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-sm font-bold">
                      {getInitials(activeOrg.displayName)}
                    </AvatarFallback>
                  )}
                </Avatar>
                <div className="pb-1">
                  <p className="text-foreground text-sm font-semibold">{activeOrg.displayName}</p>
                  <p className="text-muted-foreground text-xs">{KIND_LABEL[activeOrg.kind]}</p>
                </div>
              </div>
            </div>
            <DropdownMenuSeparator className="my-2" />
          </>
        )}

        {/* ── Groupe : Espaces de travail (staff) ──────────────── */}
        {staffOrgs.length > 0 && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-muted-foreground text-[11px] uppercase tracking-wider">
                {t.has('workspaces') ? t('workspaces') : 'Espaces de travail'}
              </DropdownMenuLabel>
              {staffOrgs.map(renderOrg)}
            </DropdownMenuGroup>
          </>
        )}

        {/* ── Groupe : Espaces clients (customer/supplier) ─────── */}
        {clientOrgs.length > 0 && (
          <>
            {staffOrgs.length > 0 && <DropdownMenuSeparator className="my-2" />}
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-muted-foreground text-[11px] uppercase tracking-wider">
                {t.has('clientSpaces') ? t('clientSpaces') : 'Espaces clients'}
              </DropdownMenuLabel>
              {clientOrgs.map(renderOrg)}
            </DropdownMenuGroup>
          </>
        )}

        {/* ── Créer une organisation ───────────────────────────── */}
        {showCreateButton && (
          <>
            <DropdownMenuSeparator className="my-2" />
            <DropdownMenuItem
              render={<Link href={dashboardPaths.newOrganization} />}
              className="text-muted-foreground gap-3 p-2.5 text-sm"
            >
              <div className="border-border flex size-8 items-center justify-center rounded-md border border-dashed">
                <HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden />
              </div>
              <span>
                {t.has('createOrganization') ? t('createOrganization') : 'Créer une organisation'}
              </span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

OrganizationSwitcher.displayName = 'OrganizationSwitcher';
