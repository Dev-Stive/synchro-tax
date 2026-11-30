'use client';

/**
 * Rôle : **Table d'administration des administrations fiscales —
 * prop-driven**. Reçoit les lignes, la query et les callbacks du parent
 * (`app/[locale]/(app)/admin/reference/tax-authorities/page.tsx`) et
 * gère uniquement son **UI interne** :
 *
 *   - debounce de recherche (350 ms),
 *   - pagination keyset (pile de curseurs visités),
 *   - faceted filters UI (`kind` + `countryCode`),
 *   - configuration des colonnes (`useTaxAuthorityColumns`),
 *   - options de pays activés via `useEnabledCountries` (cache TanStack partagé),
 *   - rendu de `<DataTable>`.
 *
 * **Contrat avec le parent** — identique à `<CountriesTable>` :
 *
 *   ```
 *   Parent (page)                          Enfant (TaxAuthoritiesTable)
 *   ──────────────────────────────────────────────────────────────────
 *   query           ──────── props ─────► query + onQueryChange
 *   data            ──────── props ─────► data
 *   nextCursor      ──────── props ─────► nextCursor
 *   isLoading       ──────── props ─────► isLoading
 *   mutations       ──────── props ─────► actions + onUpdateTaxAuthority
 *                   ◄──── onQueryChange ──── filter/search/limit change
 *                   ◄──── onUpdateTaxAuthority ── inline save
 *                   ◄──── onCreateClick  ──── route création
 *                   ◄──── onRowClick     ──── route détail
 *   ```
 *
 * **State interne** (NON exposé) :
 *
 *   - `searchValue` — frappes courantes, débouncées vers `query.q`
 *     via `onQueryChange` après 350 ms. Empêche l'input de perdre la
 *     frappe pendant le debounce.
 *
 *   - `cursorState` — pile de curseurs visités, mémorisée par index
 *     de page. `filterKey` (filtres et taille de page, hors curseur)
 *     remet la navigation à la première page lorsqu’il change.
 *
 *   - `queryRef` — miroir de `query` (props) pour identité stable de
 *     `emitQueryChange`. Évite le cycle infini : sans ce ref,
 *     `emitQueryChange` changerait d'identité à chaque render (car
 *     `query` change), relançant le debounce → boucle.
 *
 * **Pagination keyset** — la pile n'est **jamais tronquée** au retour
 * arrière : un prev/next réutilise les curseurs mémorisés, donc pas de
 * re-fetch de la page 1. Un **changement de filtre ou de limite** reset la
 * pile (`emitQueryChange` remet `cursors=[undefined]`,
 * `pageIndex=0`). `handlePageChange` NE passe PAS par
 * `emitQueryChange` — il appelle `onQueryChange` avec le curseur
 * mémorisé sans reset.
 *
 * **Faceted filters** :
 *   - `kind` — 5 options statiques (`TAX_AUTHORITY_KINDS`, définies dans `./types`).
 *   - `countryCode` — options dynamiques via `useEnabledCountries()`.
 *     La table les utilise pour la facette; `columns.tsx` utilise le
 *     même hook pour les tooltips de pays et TanStack Query mutualise
 *     le cache.
 *
 * ⚠️ **`filterKey` — sérialisation stable** — les filtres sont
 *    sérialisés dans un ordre FIXE (pas d'ordre d'insertion JS). Sans
 *    ça, `{ q: 'foo', kind: 'tax' }` et `{ kind: 'tax', q: 'foo' }`
 *    produiraient des clés différentes ⇒ reset intempestif de la
 *    pile de curseurs.
 *
 * ⚠️ **Reset de navigation** — une nouvelle recherche, facette ou
 *    limite efface le curseur et redémarre la pagination. Les
 *    changements de page, eux, réutilisent les curseurs mémorisés.
 *
 * ⚠️ **A11y** — la table hérite de `<DataTable>` qui gère
 *    `aria-sort` et `aria-busy`. La recherche a `aria-label`, les
 *    faceted filters sont des boutons `aria-pressed`.
 *
 * ⚠️ **i18n — `admin.reference.taxAuthorities.*`** — clés utilisées :
 *      - `filters.kind`, `filters.country`
 *      - `kinds.{tax,customs,social_security,treasury,other}`
 *      - `actions.create`
 *      - `table.{searchPlaceholder,emptyTitle,emptyDescription,emptySearchTitle,emptySearchDescription}`
 *      - `pagination.{limit,page}`
 *      - `actions.viewDetails`, `actions.edit`, `actions.delete`
 *
 * Dépend de :
 *   - `react` (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`)
 *   - `next-intl` (`useTranslations`)
 *   - `@tanstack/react-table` (`ColumnDef`)
 *   - `@/components/tables/data-table` (`DataTable`)
 *   - `@/components/tables/types` (`CursorState`, `FacetedFilterConfig`)
 *   - `@/features/reference/hooks` (`useEnabledCountries`)
 *   - `./columns` (`useTaxAuthorityColumns`)
 *   - `./types` (`TAX_AUTHORITY_KINDS`, props, query et kind)
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/admin/reference/tax-authorities/page.tsx`
 */

import * as React from 'react';
import { BankIcon, Flag02Icon } from '@hugeicons/core-free-icons';
import { useLocale, useTranslations } from 'next-intl';

import { DataTable } from '@/components/tables/data-table';
import type { CursorState, FacetedFilterConfig } from '@/components/tables/types';
import { getLocalizedCountryName } from '@/lib/utils/country';

import { useEnabledCountries } from '@/features/reference/hooks';

import { useTaxAuthorityColumns } from './columns';
import { TAX_AUTHORITY_KINDS } from './types';
import type { TaxAuthoritiesTableProps, TaxAuthoritiesTableQuery } from './types';

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ════════════════════════════════════════════════════════════════════════════

/** Options du sélecteur de limite par page. */
const PAGE_LIMIT_OPTIONS = [10, 25, 50, 100, 200] as const;

/** Délai de debounce de la recherche (ms). */
const SEARCH_DEBOUNCE_MS = 350;

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sérialise les filtres et la limite dans un ordre stable, sans curseur.
 * La limite fait partie de la clé car un changement de taille de page
 * repart de la première page; le curseur courant ne doit pas identifier
 * un jeu de filtres.
 *
 * @param query Paramètres contrôlés par la page parente.
 * @returns Clé stable de la combinaison de filtres et de limite.
 */
function getFilterKey(query: TaxAuthoritiesTableQuery): string {
  return JSON.stringify([
    query.q ?? '',
    query.kind ?? '',
    query.countryCode ?? '',
    query.limit ?? 50,
  ]);
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Table d'administration des administrations fiscales — prop-driven.
 *
 * @param props Données déjà chargées, query contrôlée, callbacks métier
 *   et options d’affichage.
 * @returns Barre de recherche/filtres et table à pagination keyset.
 */
export function TaxAuthoritiesTable(props: TaxAuthoritiesTableProps): React.JSX.Element {
  const {
    data,
    query,
    nextCursor,
    isLoading = false,
    onQueryChange,
    showCountryFilter = true,
    actions,
    onCreateClick,
    onRowClick,
    onUpdateTaxAuthority,
    columnConfig,
    className,
    emptyTitle,
    emptyDescription,
    emptyMessage,
    skeletonRows = 8,
  } = props;

  const t = useTranslations('admin.reference.taxAuthorities');
  const displayLocale = useLocale();

  // ── Recherche contrôlée localement, puis transmise au backend ─────
  const [searchValue, setSearchValue] = React.useState(query.q ?? '');

  // ── Miroir de query pour callbacks stables et événements rapprochés ─
  const queryRef = React.useRef(query);

  React.useEffect(() => {
    queryRef.current = query;
  }, [query]);

  // ── Pagination keyset ─────────────────────────────────────────────
  const filterKey = getFilterKey(query);
  const [cursorState, setCursorState] = React.useState<CursorState>({
    filterKey,
    pageIndex: 0,
    cursors: [query.cursor],
  });

  /**
   * État de curseur effectif — recalculé à chaque render pour
   * neutraliser les états obsolètes quand le filtre change.
   *
   * ⚠️ Si `filterKey` change, on renvoie un état neuf index 0 ⇒ les
   *    curseurs mémorisés de l'ancien filtre sont ignorés (mais pas
   *    perdus — l'ancien `cursorState` reste en state, prêt à être
   *    réutilisé si l'utilisateur revient au filtre précédent).
   */
  const activeCursorState = React.useMemo<CursorState>(
    () =>
      cursorState.filterKey === filterKey
        ? cursorState
        : { filterKey, pageIndex: 0, cursors: [undefined] },
    [cursorState, filterKey],
  );

  // ── Émission de changements de query ──────────────────────────────
  const emitQueryChange = React.useCallback(
    (patch: Partial<TaxAuthoritiesTableQuery>) => {
      const next: TaxAuthoritiesTableQuery = {
        ...queryRef.current,
        ...patch,
        cursor: undefined,
      };
      queryRef.current = next;
      const nextFilterKey = getFilterKey(next);
      setCursorState({ filterKey: nextFilterKey, pageIndex: 0, cursors: [undefined] });
      onQueryChange(next);
    },
    [onQueryChange],
  );

  // ── Debounce de la recherche ──────────────────────────────────────
  React.useEffect(() => {
    const normalizedSearch = searchValue.trim();
    if (normalizedSearch === (query.q ?? '')) return;
    const timer = window.setTimeout(
      () => emitQueryChange({ q: normalizedSearch || undefined }),
      SEARCH_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [emitQueryChange, query.q, searchValue]);

  const externalFilters = React.useMemo<Record<string, string[]>>(
    () => ({
      kind: query.kind ? [query.kind] : [],
      countryCode: query.countryCode ? [query.countryCode] : [],
    }),
    [query.countryCode, query.kind],
  );

  // ── Pagination keyset indexée, comme le contrat partagé DataTable ─
  const handlePageChange = React.useCallback(
    (targetPageIndex: number) => {
      if (
        targetPageIndex < 0 ||
        targetPageIndex > activeCursorState.pageIndex + 1 ||
        (targetPageIndex > activeCursorState.pageIndex && !nextCursor)
      ) {
        return;
      }

      const cursors = [...activeCursorState.cursors];
      if (targetPageIndex > activeCursorState.pageIndex && nextCursor) {
        cursors[targetPageIndex] = nextCursor;
      }

      const cursor = cursors[targetPageIndex];
      setCursorState({ filterKey, pageIndex: targetPageIndex, cursors });
      const nextQuery = { ...queryRef.current, cursor };
      queryRef.current = nextQuery;
      onQueryChange(nextQuery);
    },
    [activeCursorState, filterKey, nextCursor, onQueryChange],
  );

  // ── Options pour le faceted filter pays ───────────────────────────
  const countries = useEnabledCountries();
  const countryOptions = React.useMemo(
    () =>
      (countries.data ?? []).map((country) => ({
        value: country.code,
        label: getLocalizedCountryName(
          country.code,
          displayLocale,
          displayLocale.startsWith('fr') ? country.nameFr : country.nameEn,
        ),
        icon: Flag02Icon,
      })),
    [countries.data, displayLocale],
  );

  // ── Faceted filters ───────────────────────────────────────────────
  const facetedFilters: FacetedFilterConfig[] = React.useMemo(() => {
    const filters: FacetedFilterConfig[] = [
      {
        columnId: 'kind',
        title: t('filters.kind'),
        singleSelect: true,
        options: TAX_AUTHORITY_KINDS.map((kind) => ({
          value: kind,
          label: t(`kinds.${kind}`),
          icon: BankIcon,
        })),
      },
    ];
    if (showCountryFilter && countryOptions.length > 0) {
      filters.push({
        columnId: 'countryCode',
        title: t('filters.country'),
        singleSelect: true,
        options: countryOptions,
      });
    }
    return filters;
  }, [t, countryOptions, showCountryFilter]);

  const handleFiltersChange = React.useCallback(
    (filters: Record<string, string[]>) => {
      emitQueryChange({
        kind: filters.kind?.[0],
        countryCode: filters.countryCode?.[0],
      });
    },
    [emitQueryChange],
  );

  const handleResetFilters = React.useCallback(() => {
    setSearchValue('');
    emitQueryChange({ q: undefined, kind: undefined, countryCode: undefined });
  }, [emitQueryChange]);

  // ── Colonnes ──────────────────────────────────────────────────────
  const columns = useTaxAuthorityColumns({
    actions,
    variant: onUpdateTaxAuthority ? 'editable' : 'simple',
    onUpdateTaxAuthority,
    columnConfig,
  });

  const currentLimit = query.limit ?? 50;
  const pageSizeOptions = ([...PAGE_LIMIT_OPTIONS] as number[]).includes(currentLimit)
    ? [...PAGE_LIMIT_OPTIONS]
    : [...PAGE_LIMIT_OPTIONS, currentLimit].sort((a, b) => a - b);
  const isSearchPending = searchValue.trim() !== (query.q ?? '');
  const isTableBusy = isLoading || isSearchPending;

  // ── Rendu ─────────────────────────────────────────────────────────
  return (
    <DataTable
      data={data}
      columns={columns}
      className={className}
      emptyTitle={query.q ? t('table.emptySearchTitle') : (emptyTitle ?? t('table.emptyTitle'))}
      emptyDescription={
        query.q
          ? t('table.emptySearchDescription')
          : (emptyDescription ?? t('table.emptyDescription'))
      }
      emptyMessage={emptyMessage}
      emptyIcon={BankIcon}
      createButtonText={onCreateClick ? t('actions.create') : undefined}
      onCreateNew={onCreateClick}
      addButtonText={onCreateClick ? t('actions.create') : undefined}
      onAddClick={onCreateClick}
      enableRowSelection={false}
      enablePagination
      manualPagination
      paginationMode="cursor"
      pageSizeOptions={pageSizeOptions}
      pageIndex={activeCursorState.pageIndex}
      pageSize={currentLimit}
      hasNextPage={Boolean(nextCursor)}
      paginationLoading={isTableBusy}
      pageSizeLabel={t('pagination.limit')}
      pageLabel={t('pagination.page', { current: activeCursorState.pageIndex + 1 })}
      onPageChange={handlePageChange}
      onPageSizeChange={(limit) => emitQueryChange({ limit })}
      isLoading={isTableBusy}
      skeletonRows={skeletonRows}
      facetedFilters={facetedFilters}
      searchColumn="name"
      searchPlaceholder={t('table.searchPlaceholder')}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      disableLocalSearch
      externalFilters={externalFilters}
      onFiltersChange={handleFiltersChange}
      disableLocalFilters
      onResetFilters={handleResetFilters}
      onRowClick={onRowClick}
    />
  );
}

TaxAuthoritiesTable.displayName = 'TaxAuthoritiesTable';
