/**
 * Rôle : **Dashboard d'accueil authentifié** — point d'entrée principal
 * après login.
 *
 * **Sections (dans l'ordre vertical)** :
 *   1. **Header 2-colonnes** (lg+) — titre + description + CTA
 *      (colonne gauche), carrousel des capacités (colonne droite).
 *      Sur mobile : empilées verticalement.
 *   2. **Stats** — 3 compteurs (staff / customer / supplier) en
 *      `<dl className="grid grid-cols-2 sm:grid-cols-3">`.
 *   3. **Toolbar** — recherche + toggle grid/table + refresh.
 *   4. **Listing** — `<OrganizationSelectionList>` filtré + empty
 *      search state si 0 résultat.
 *   5. **Frise d'activité** — `<OrganizationActivityTimeline>`.
 *
 * **Empty state** — si `organizations.length === 0`, délègue
 * INTÉGRALEMENT à `<OrganizationEmptyState>` (hero plein écran, pas
 * de chrome). Le dashboard ne rend AUCUN élément de navigation dans
 * ce cas — l'utilisateur a un seul objectif : créer son organisation.
 *
 * **Scrollabilité** — `overflow-y-auto` sur le conteneur racine.
 *    Le dashboard n'essaie PAS de tenir dans un viewport fixe — le
 *    contenu (stats + toolbar + cards détaillées + frise) peut
 *    dépasser. Le scroll de la page est géré par le parent `(app)`
 *    layout qui a déjà `overflow-hidden` sur `<main>` — le dashboard
 *    est le seul enfant scrollable.
 *
 * **Recherche client-side** — le `filtered` filtre sur
 *    `displayName + roleCode + kind`. Pour des centaines d'orgs,
 *    passer à une recherche server (`?q=`) serait nécessaire. En V1,
 *    le nombre d'orgs par user est petit (< 20) — le client-side
 *    suffit.
 *
 * **Refresh** — invalide la query React Query des organisations.
 *    `isRefreshPending` reflète le fetch effectif. Pas de spinner
 *    bloquant — les données restent visibles pendant l'actualisation.
 *
 * **Source initiale** — le layout authentifié charge déjà les
 *    organisations dans la session. Le loader initialise sa query depuis
 *    `useAuth().organizations`, évitant une seconde requête à l'arrivée.
 *
 * ⚠️ **Aucune cover fictive** — le DTO `MyOrganization` n'expose
 *    PAS de `coverUrl`. Le dashboard ne remplit PAS cette lacune
 *    avec des images d'illustration. Les cards utilisent le logo
 *    réel (`organization.logoUrl`) ou un fallback icône
 *    (`<Building03Icon />`). Cf. `<OrganizationSelectionList>`.
 *
 * ⚠️ **Tailwind v4** — `bg-linear-*` (remplace `bg-gradient-*`).
 *    Utilisé dans l'empty state et le welcome carousel.
 *
 * ⚠️ **Layout max-width** — `max-w-[1280px]` centré horizontalement.
 *    Cohérent avec le shell applicatif (sidebar + topbar). Sur très
 *    grand écran, évite les cards étirées à 2000px.
 *
 * ⚠️ **i18n — namespace `organizations.dashboard.*`** — clés :
 *    - `eyebrow`, `subtitle`, `stats.{staff,customer,supplier}`,
 *    - `searchPlaceholder`, `viewToggleLabel`, `viewGrid`,
 *      `viewTable`, `refreshLabel`,
 *    - `openOrganization`, `searchEmptyTitle`,
 *      `searchEmptyDescription`, `searchClear`,
 *    - `carousel.{label,eyebrow,progressLabel}` (welcome carousel),
 *    - `card.*` (labels détaillés des cards),
 *    - `activity.{eyebrow,title,description,joinedOrg}` (timeline).
 *
 * Dépend de :
 *   - `react` (`useEffect`, `useMemo`, `useState`)
 *   - `@tanstack/react-query` (`useQuery`, `useQueryClient`, `useIsFetching`)
 *   - `next-intl` (`useTranslations`)
 *   - `@hugeicons/core-free-icons` (`Add01Icon`,
 *     `GridViewIcon`, `RefreshIcon`, `Search01Icon`,
 *     `TableIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@/components/common/empty-state` (`EmptyState`)
 *   - `@/features/me/organizations/organization-empty-state`
 *   - `@/features/me/organizations/organization-activity-timeline`
 *   - `@/features/me/organizations/organization-selection-list`
 *   - `@/features/me/organizations/organization-welcome-carousel`
 *   - `@/features/me/organizations/api` (`MyOrganization`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/providers/auth-provider` (`useAuth`)
 *   - `@/lib/constants/routes` (`dashboardPaths`)
 *   - `@workspace/ui/components/button` (`Button`, `buttonVariants`)
 *   - `@workspace/ui/components/input` (`Input`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/dashboard/page.tsx`
 */

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ListMyOrganizationsResponseDto } from '@workspace/contracts';

import {
  Add01Icon,
  GridViewIcon,
  RefreshIcon,
  Search01Icon,
  TableIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { EmptyState } from '@/components/common/empty-state';
import { Spinner } from '@/components/common/loading';
import { OrganizationActivityTimeline } from '@/features/me/organizations/organization-activity-timeline';
import { OrganizationEmptyState } from '@/features/me/organizations/organization-empty-state';
import { OrganizationSelectionList } from '@/features/me/organizations/organization-selection-list';
import { OrganizationWelcomeCarousel } from '@/features/me/organizations/organization-welcome-carousel';
import type { MyOrganization } from '@/features/me/organizations/api';
import { http } from '@/lib/api/client';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { dashboardPaths } from '@/lib/constants/routes';
import { meKeys } from '@/lib/state/query-keys';
import { Button, buttonVariants } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

type ViewMode = 'grid' | 'table';

interface OrganizationDashboardProps {
  /** Accès organisationnels actifs retournés par l'API. */
  organizations: MyOrganization[];
}

const LONG_LOAD_NOTICE_DELAY_MS = 8_000;

/**
 * Initialise la query depuis les organisations de la session authentifiée.
 *
 * Le layout parent a déjà chargé cette liste avec `requireSession()`. La
 * réutiliser évite un aller-retour réseau au montage du dashboard.
 *
 * @returns Le listing ou l'état d'attente/reprise si la query est absente.
 */
export function OrganizationDashboardLoader() {
  const t = useTranslations('organizations.dashboard');
  const { organizations: sessionOrganizations } = useAuth();
  const [longLoad, setLongLoad] = useState(false);
  const query = useQuery({
    queryKey: meKeys.organizations(),
    queryFn: async () => {
      const response = await http.get<ListMyOrganizationsResponseDto>('/v1/me/organizations');
      return Array.isArray(response.items) ? response.items : [];
    },
    // Le layout authentifié a déjà chargé ces données dans la session.
    // On initialise la query avec elles pour éviter un second appel à l'arrivée.
    initialData: sessionOrganizations,
    staleTime: 30_000,
  });
  const isLoading = query.isPending || (query.isFetching && query.data === undefined);

  useEffect(() => {
    if (!isLoading) return;

    const timer = window.setTimeout(() => setLongLoad(true), LONG_LOAD_NOTICE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  if (query.data !== undefined) {
    return <OrganizationDashboard organizations={query.data} />;
  }

  if (isLoading) {
    return (
      <section
        aria-busy="true"
        aria-live="polite"
        className="flex min-h-[65svh] flex-1 flex-col items-center justify-center gap-5 px-5 py-12 text-center"
      >
        <Spinner size="xl" ariaLabel={t('initialLoading')} />
        <div className="max-w-md space-y-2">
          <h1 className="text-foreground text-lg font-semibold">
            {longLoad ? t('longLoading') : t('initialLoading')}
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {longLoad ? t('retryingConnection') : t('initialLoadingDescription')}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      role="alert"
      className="flex min-h-[65svh] flex-1 flex-col items-center justify-center gap-5 px-5 py-12 text-center"
    >
      <div className="max-w-md space-y-2">
        <h1 className="text-foreground text-lg font-semibold">{t('loadErrorTitle')}</h1>
        <p className="text-muted-foreground text-sm leading-relaxed">{t('loadErrorDescription')}</p>
        <p className="text-muted-foreground text-xs leading-relaxed">{t('connectionHint')}</p>
      </div>
      <Button
        type="button"
        onClick={() => void query.refetch()}
        disabled={query.isFetching}
        className="min-w-36"
      >
        {query.isFetching ? t('retrying') : t('retryLoad')}
      </Button>
    </section>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

export function OrganizationDashboard({ organizations }: OrganizationDashboardProps) {
  const t = useTranslations('organizations.dashboard');
  const tRoot = useTranslations('organizations');
  const queryClient = useQueryClient();

  // ── État local ──────────────────────────────────────────────────────
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const isRefreshPending = useIsFetching({ queryKey: meKeys.organizations() }) > 0;

  // ── Filtrage ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return organizations;
    return organizations.filter((org) => {
      const haystack = `${org.displayName} ${org.roleCode ?? ''} ${org.kind}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [organizations, search]);

  // ── Stats ───────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const staff = organizations.filter((o) => o.kind === 'staff').length;
    const customer = organizations.filter((o) => o.kind === 'customer').length;
    const supplier = organizations.filter((o) => o.kind === 'supplier').length;
    return [
      { label: t('stats.staff'), value: staff },
      { label: t('stats.customer'), value: customer },
      { label: t('stats.supplier'), value: supplier },
    ];
  }, [organizations, t]);

  // ── Empty state ─────────────────────────────────────────────────────
  if (organizations.length === 0) {
    return <OrganizationEmptyState />;
  }

  // ── Refresh ─────────────────────────────────────────────────────────
  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: meKeys.organizations() });
  };

  // ── Rendu ───────────────────────────────────────────────────────────
  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col">
        {/* ═══ Header 2-colonnes ══════════════════════════════════ */}
        <header className="shrink-0 px-5 pb-5 pt-8 sm:px-8 lg:px-10">
          <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-8">
            {/* ── Colonne gauche : titre + CTA ─────────────────── */}
            <div className="flex min-w-0 flex-col items-start justify-center py-2">
              <p className="text-primary text-[10px] font-semibold uppercase tracking-[0.18em]">
                {t('eyebrow')}
              </p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight lg:text-4xl">
                {tRoot('title')}
              </h1>
              <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-relaxed">
                {t('subtitle', { count: organizations.length })}
              </p>
              <Link
                href={dashboardPaths.newOrganization}
                className={cn(
                  buttonVariants({ variant: 'default', size: 'lg' }),
                  'mt-5 h-11 shrink-0 rounded-xl px-5 shadow-sm',
                )}
              >
                <HugeiconsIcon icon={Add01Icon} className="mr-1.5 size-4" aria-hidden />
                {tRoot('createOrganization')}
              </Link>
            </div>

            {/* ── Colonne droite : carrousel capacités ─────────── */}
            <OrganizationWelcomeCarousel />
          </div>

          {/* ── Stats ────────────────────────────────────────────── */}
          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="bg-card/55 ring-border/35 rounded-lg px-4 py-3 ring-1"
              >
                <dt className="text-muted-foreground text-[10px] font-semibold uppercase tracking-[0.12em]">
                  {stat.label}
                </dt>
                <dd className="text-foreground mt-1 text-2xl font-semibold tabular-nums">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </header>

        {/* ═══ Toolbar ═════════════════════════════════════════════ */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 px-5 pb-4 sm:px-8 lg:px-10">
          {/* Recherche */}
          <div className="relative max-w-xs flex-1">
            <HugeiconsIcon
              icon={Search01Icon}
              className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('searchPlaceholder')}
              className="bg-card/75 h-11 rounded-xl pl-9 shadow-sm backdrop-blur-sm"
              aria-label={t('searchPlaceholder')}
            />
          </div>

          {/* Toggle view */}
          <div
            className="bg-muted/70 border-border/70 inline-flex h-11 items-center rounded-xl border p-1 backdrop-blur-sm"
            role="tablist"
            aria-label={t('viewToggleLabel')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors',
                viewMode === 'grid'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <HugeiconsIcon icon={GridViewIcon} className="size-4" aria-hidden />
              <span className="hidden sm:inline">{t('viewGrid')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors',
                viewMode === 'table'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <HugeiconsIcon icon={TableIcon} className="size-4" aria-hidden />
              <span className="hidden sm:inline">{t('viewTable')}</span>
            </button>
          </div>

          {/* Refresh */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            disabled={isRefreshPending}
            aria-label={t('refreshLabel')}
            className="bg-card/75 size-11 rounded-xl shadow-sm backdrop-blur-sm"
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              className={cn('size-4', isRefreshPending && 'animate-spin')}
              aria-hidden
            />
          </Button>
        </div>

        {/* ═══ Listing ═════════════════════════════════════════════ */}
        <div className="px-5 pb-6 sm:px-8 lg:px-10">
          {filtered.length === 0 ? (
            <EmptyState
              variant="default"
              title={t('searchEmptyTitle')}
              description={t('searchEmptyDescription', { query: search })}
              action={
                <Button
                  variant="outline"
                  size="default"
                  onClick={() => setSearch('')}
                  className="h-10 rounded-xl px-4"
                >
                  {t('searchClear')}
                </Button>
              }
            />
          ) : (
            <OrganizationSelectionList organizations={filtered} viewMode={viewMode} />
          )}
        </div>

        {/* ═══ Frise d'activité ═══════════════════════════════════ */}
        <OrganizationActivityTimeline organizations={organizations} />
      </div>
    </div>
  );
}

OrganizationDashboard.displayName = 'OrganizationDashboard';
