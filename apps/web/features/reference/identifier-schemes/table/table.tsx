'use client';

/**
 * Rôle : **Table d'administration des schémas d'identifiant —
 * prop-driven**. Reçoit TOUTES ses données et callbacks du parent
 * (`app/[locale]/(app)/admin/reference/identifier-schemes/page.tsx`)
 * et gère uniquement son **UI interne** :
 *
 *   - debounce de recherche (350 ms),
 *   - pagination keyset (pile de curseurs visités, PK `code`),
 *   - faceted filters UI (`kind` + `countryCode` + `isEnabled`),
 *   - configuration des colonnes (`useIdentifierSchemeColumns`),
 *   - rendu de `<DataTable>`.
 *
 * **Contrat parent → enfant** — identique à `<CountriesTable>` /
 * `<TaxAuthoritiesTable>` : la page possède `query` (source de
 * vérité), la table émet des intentions via `onQueryChange`.
 *
 * **State interne** (NON exposé) :
 *   - `searchValue` — input local, débouncé vers `query.q`.
 *   - `cursorState` — pile keyset pour prev sans re-fetch.
 *   - `queryRef` — miroir pour identité stable de `emitQueryChange`.
 *
 * **Pagination keyset — spécificité `identifier_schemes`** — le
 * curseur est le dernier `code` de la page (tri `code ASC`), pas
 * `createdAt` (cette table n'a pas de `created_at`). Le helper
 * `getFilterKey` inclut `q`, `kind`, `countryCode`, `isEnabled` et
 * `limit`, car les limites différentes créent des bornes de page différentes.
 *
 * **Faceted filters** :
 *   - `kind` — 5 options statiques (`IDENTIFIER_SCHEME_KINDS`).
 *   - `countryCode` — dynamique via `useEnabledCountries()`.
 *   - `isEnabled` — 2 options (`true` / `false`).
 *
 * ⚠️ **`filterKey` — stabilité structurelle** — sérialisation dans un
 *    ordre FIXE. Pas d'ordre d'insertion JS.
 *
 * ⚠️ **Reset au changement de filtre ou de limite** — détecté via
 *    `isFilterPatch` sur `q`, `kind`, `countryCode`, `isEnabled`.
 *    Une nouvelle limite repart aussi de la première page, car les
 *    curseurs déjà visités correspondent à d'autres frontières de page.
 *
 * ⚠️ **A11y** — héritée de `<DataTable>` (`aria-sort`, `aria-busy`,
 *    `aria-pressed` sur les filtres).
 *
 * ⚠️ **i18n — `admin.reference.identifierSchemes.*`** — clés utilisées :
 *      - `filters.{kind,country,enabled}`
 *      - `kinds.{tax_id,company_registry,national_id,social_security,other}`
 *      - `values.{enabled,disabled}`
 *      - `actions.create`
 *      - `table.searchPlaceholder`
 *      - `pagination.{limit,page}`
 *
 * Dépend de :
 *   - `react` (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`)
 *   - `next-intl` (`useTranslations`)
 *   - `@hugeicons/core-free-icons` (`IdIcon`) — icône empty state
 *   - `@tanstack/react-table` (`ColumnDef`)
 *   - `@workspace/contracts` (`IDENTIFIER_SCHEME_KINDS` — depuis `./types`)
 *   - `@/components/tables/data-table` (`DataTable`)
 *   - `@/components/tables/types` (`CursorState`, `FacetedFilterConfig`)
 *   - `@/features/reference/hooks` (`useEnabledCountries`)
 *   - `./columns` (`useIdentifierSchemeColumns`)
 *   - `./types` (`IDENTIFIER_SCHEME_KINDS`, `IdentifierSchemesTableProps`,
 *     `IdentifierSchemesTableQuery`)
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/admin/reference/identifier-schemes/page.tsx`
 */

import * as React from 'react';
import {
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Flag02Icon,
  IdIcon,
} from '@hugeicons/core-free-icons';
import { useLocale, useTranslations } from 'next-intl';

import { DataTable } from '@/components/tables/data-table';
import type { CursorState, FacetedFilterConfig } from '@/components/tables/types';
import { useEnabledCountries } from '@/features/reference/hooks';

import { useIdentifierSchemeColumns } from './columns';
import {
  IDENTIFIER_SCHEME_KINDS,
  type IdentifierSchemesTableProps,
  type IdentifierSchemesTableQuery,
} from './types';

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ════════════════════════════════════════════════════════════════════════════

const PAGE_LIMIT_OPTIONS = [10, 25, 50, 100, 200] as const;
const SEARCH_DEBOUNCE_MS = 350;

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sérialise les filtres dans un ordre FIXE pour produire une clé
 * stable. Exclut `cursor` et `limit` (cf. JSDoc de fichier).
 */
function getFilterKey(query: IdentifierSchemesTableQuery): string {
  return JSON.stringify({
    q: query.q ?? '',
    kind: query.kind ?? '',
    countryCode: query.countryCode ?? '',
    isEnabled: query.isEnabled ?? '',
    limit: query.limit ?? 50,
  });
}

/**
 * Détecte si un patch modifie les filtres (⇒ reset de la pile).
 */
function isFilterPatch(patch: Partial<IdentifierSchemesTableQuery>): boolean {
  return (
    Object.prototype.hasOwnProperty.call(patch, 'q') ||
    Object.prototype.hasOwnProperty.call(patch, 'kind') ||
    Object.prototype.hasOwnProperty.call(patch, 'countryCode') ||
    Object.prototype.hasOwnProperty.call(patch, 'isEnabled')
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Table d'administration des schémas d'identifiant — prop-driven.
 *
 * @param props — voir `IdentifierSchemesTableProps`.
 * @returns Toolbar (recherche + filtres) et tableau paginé.
 */
export function IdentifierSchemesTable(props: IdentifierSchemesTableProps): React.JSX.Element {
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
    onUpdateIdentifierScheme,
    columnConfig,
    className,
    emptyTitle,
    emptyDescription,
    emptyMessage,
    skeletonRows = 8,
  } = props;

  const t = useTranslations('admin.reference.identifierSchemes');
  const locale = useLocale();

  // ── Recherche locale (debounced vers query.q) ──────────────────────
  const [searchValue, setSearchValue] = React.useState(query.q ?? '');

  // ── Miroir de `query` pour identité stable de `emitQueryChange` ────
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

  const activeCursorState = React.useMemo<CursorState>(
    () =>
      cursorState.filterKey === filterKey
        ? cursorState
        : { filterKey, pageIndex: 0, cursors: [undefined] },
    [cursorState, filterKey],
  );

  // ── emitQueryChange ───────────────────────────────────────────────
  const emitQueryChange = React.useCallback(
    (changes: Partial<IdentifierSchemesTableQuery>) => {
      const resetsCursorStack =
        isFilterPatch(changes) || Object.prototype.hasOwnProperty.call(changes, 'limit');
      const nextQuery: IdentifierSchemesTableQuery = {
        ...queryRef.current,
        ...changes,
        cursor: resetsCursorStack ? undefined : queryRef.current.cursor,
      };
      queryRef.current = nextQuery;
      const nextFilterKey = getFilterKey(nextQuery);
      if (resetsCursorStack) {
        setCursorState({
          filterKey: nextFilterKey,
          pageIndex: 0,
          cursors: [undefined],
        });
      }
      onQueryChange(nextQuery);
    },
    [onQueryChange],
  );

  // ── Debounce de la recherche ──────────────────────────────────────
  React.useEffect(() => {
    if (searchValue.trim() === (query.q ?? '')) return;
    const timeout = window.setTimeout(() => {
      emitQueryChange({ q: searchValue.trim() || undefined });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
  }, [emitQueryChange, query.q, searchValue]);

  // ── Filtres facettés ──────────────────────────────────────────────
  const countries = useEnabledCountries();
  const countryOptions = React.useMemo(
    () =>
      (countries.data ?? []).map((country) => ({
        value: country.code,
        label: locale.startsWith('fr') ? country.nameFr : country.nameEn,
        icon: Flag02Icon,
      })),
    [countries.data, locale],
  );

  const externalFilters = React.useMemo<Record<string, string[]>>(
    () => ({
      kind: query.kind ? [query.kind] : [],
      countryCode: query.countryCode ? [query.countryCode] : [],
      isEnabled: query.isEnabled !== undefined ? [String(query.isEnabled)] : [],
    }),
    [query.kind, query.countryCode, query.isEnabled],
  );

  const facetedFilters = React.useMemo<FacetedFilterConfig[]>(() => {
    const filters: FacetedFilterConfig[] = [
      {
        columnId: 'kind',
        title: t('filters.kind'),
        singleSelect: true,
        options: IDENTIFIER_SCHEME_KINDS.map((kind) => ({
          value: kind,
          label: t(`kinds.${kind}`),
          icon: IdIcon,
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
    filters.push({
      columnId: 'isEnabled',
      title: t('filters.enabled'),
      singleSelect: true,
      options: [
        { value: 'true', label: t('values.enabled'), icon: CheckmarkCircle02Icon },
        { value: 'false', label: t('values.disabled'), icon: CancelCircleIcon },
      ],
    });
    return filters;
  }, [t, countryOptions, showCountryFilter]);

  // ── Handlers ──────────────────────────────────────────────────────
  const handleFiltersChange = React.useCallback(
    (filters: Record<string, string[]>) => {
      emitQueryChange({
        kind: filters.kind?.[0] as IdentifierSchemesTableQuery['kind'] | undefined,
        countryCode: filters.countryCode?.[0],
        isEnabled: filters.isEnabled?.[0] as IdentifierSchemesTableQuery['isEnabled'] | undefined,
      });
    },
    [emitQueryChange],
  );

  const handleResetFilters = React.useCallback(() => {
    setSearchValue('');
    emitQueryChange({
      q: undefined,
      kind: undefined,
      countryCode: undefined,
      isEnabled: undefined,
    });
  }, [emitQueryChange]);

  /**
   * Pagination keyset — N'utilise PAS `emitQueryChange` (pas de
   * reset de la pile). Modifie directement `cursorState`.
   */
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

      const nextQuery: IdentifierSchemesTableQuery = {
        ...queryRef.current,
        cursor,
      };
      queryRef.current = nextQuery;
      onQueryChange(nextQuery);
    },
    [activeCursorState, filterKey, nextCursor, onQueryChange],
  );

  // ── Colonnes ──────────────────────────────────────────────────────
  const isEditable = onUpdateIdentifierScheme !== undefined;

  const columns = useIdentifierSchemeColumns({
    columnConfig,
    variant: isEditable ? 'editable' : 'simple',
    onUpdateIdentifierScheme,
    actions,
  });

  // ── Limite de page (options + custom) ─────────────────────────────
  const currentLimit = query.limit ?? 50;
  const pageLimitOptions = (PAGE_LIMIT_OPTIONS as readonly number[]).includes(currentLimit)
    ? [...PAGE_LIMIT_OPTIONS]
    : [...PAGE_LIMIT_OPTIONS, currentLimit].sort((a, b) => a - b);

  // ── Indicateur "recherche en cours" ───────────────────────────────
  const isSearchPending = searchValue.trim() !== (query.q ?? '');
  const isTableBusy = isLoading || isSearchPending;

  // ── Rendu ─────────────────────────────────────────────────────────
  return (
    <DataTable
      columns={columns}
      data={data}
      className={className}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyMessage={emptyMessage}
      emptyIcon={IdIcon}
      createButtonText={onCreateClick ? t('actions.create') : undefined}
      onCreateNew={onCreateClick}
      onAddClick={onCreateClick}
      addButtonText={onCreateClick ? t('actions.create') : undefined}
      enableRowSelection={false}
      enablePagination
      manualPagination
      paginationMode="cursor"
      pageSizeOptions={pageLimitOptions}
      pageIndex={activeCursorState.pageIndex}
      pageSize={currentLimit}
      hasNextPage={Boolean(nextCursor)}
      paginationLoading={isTableBusy}
      pageSizeLabel={t('pagination.limit')}
      pageLabel={t('pagination.page', {
        current: activeCursorState.pageIndex + 1,
      })}
      onPageChange={handlePageChange}
      onPageSizeChange={(limit) => emitQueryChange({ limit })}
      isLoading={isTableBusy}
      skeletonRows={skeletonRows}
      facetedFilters={facetedFilters}
      searchColumn="label"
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

IdentifierSchemesTable.displayName = 'IdentifierSchemesTable';
