// src/components/tables/data-table-toolbar.tsx

import { X, Filter, Plus, Search, SlidersHorizontal, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { DataTableFacetedFilter } from './data-table-faceted-filter';
import { DataTableViewOptions } from './data-table-view-options';
import type { DataTableToolbarProps } from './types';
import { useIsMobile } from '@/hooks/use-mobile';
import React from 'react';
import { cn } from '@/lib/utils';

export function DataTableToolbar<TData>({
  table,
  searchColumn = 'title',
  searchPlaceholder = 'Rechercher...',
  facetedFilters = [],
  addButtonText = 'Ajouter',
  onAddClick,
  extraActions,
  searchValue,
  onSearchChange,
  onSearchKeyDown,
  disableLocalSearch = false,
  externalFilters,
  onFiltersChange,
  disableLocalFilters = false,
  onResetFilters,
}: DataTableToolbarProps<TData>) {
  const isFiltered = table.getState().columnFilters.length > 0;
  const isMobile = useIsMobile();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [searchdrawerOpen, setSearchdrawerOpen] = React.useState(false);

  const searchColumnObj = table.getColumn(searchColumn);
  const localSearchValue = (searchColumnObj?.getFilterValue() as string) ?? '';
  const effectiveSearchValue = disableLocalSearch ? (searchValue ?? '') : localSearchValue;

  const externalActiveCount = React.useMemo(() => {
    if (!disableLocalFilters || !externalFilters) return 0;
    return Object.values(externalFilters).filter((arr) => arr.length > 0).length;
  }, [disableLocalFilters, externalFilters]);

  const activeFiltersCount = disableLocalFilters
    ? externalActiveCount
    : table.getState().columnFilters.length;

  const handleSearchChange = (value: string) => {
    if (disableLocalSearch) {
      onSearchChange?.(value);
    } else {
      searchColumnObj?.setFilterValue(value);
    }
  };

  // ── Composants partagés ─────────────────────────────────────────────────

  const SearchInput = (
    <div className="relative">
      <Search className="text-muted-foreground absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
      <Input
        placeholder={searchPlaceholder}
        value={effectiveSearchValue}
        onChange={(e) => handleSearchChange(e.target.value)}
        onKeyDown={(e) => {
          if (disableLocalSearch) {
            onSearchKeyDown?.(e);
          }
        }}
        className="h-10 w-full rounded-md pl-10 pr-10"
      />
      {effectiveSearchValue && (
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-1 top-1 h-8 w-8 rounded-full"
          onClick={() => handleSearchChange('')}
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );

  const handleFilterChange = (columnId: string, values: string[]) => {
    if (disableLocalFilters) {
      const newFilters = { ...externalFilters, [columnId]: values };
      onFiltersChange?.(newFilters);
    } else {
      const column = table.getColumn(columnId);
      column?.setFilterValue(values.length ? values : undefined);
    }
  };

  const FacetedFilters = (
    <div className="flex flex-wrap gap-2">
      {facetedFilters.map((filter) => (
        <DataTableFacetedFilter
          key={filter.columnId}
          column={table.getColumn(filter.columnId)}
          title={filter.title}
          options={filter.options}
          singleSelect={filter.singleSelect}
          onFacetChange={
            disableLocalFilters
              ? (values) => handleFilterChange(filter.columnId, values)
              : undefined
          }
          selectedValues={
            disableLocalFilters ? (externalFilters?.[filter.columnId] ?? []) : undefined
          }
        />
      ))}
    </div>
  );

  const ResetButton = (isFiltered || (disableLocalFilters && activeFiltersCount > 0)) && (
    <Button variant="ghost" size="sm" onClick={onResetFilters} className="h-9 gap-1.5 text-xs">
      <Filter className="h-3.5 w-3.5" />
      Réinitialiser les filtres
      {activeFiltersCount > 0 && (
        <Badge variant="secondary" className="ml-1 h-5 px-1 text-xs">
          {activeFiltersCount}
        </Badge>
      )}
    </Button>
  );

  const ViewOptions = <DataTableViewOptions table={table} />;

  const AddButton = addButtonText && onAddClick && (
    <Button
      size="sm"
      className="h-8 gap-1.5 bg-emerald-700 text-white shadow-sm hover:bg-emerald-800 lg:h-10"
      onClick={onAddClick}
    >
      <Plus className="h-4 w-4" />
      <span className="hidden lg:inline">{addButtonText}</span>
    </Button>
  );

  // ── Rendu Desktop ────────────────────────────────────────────────────────
  if (!isMobile) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {SearchInput}
          {FacetedFilters}
          {ResetButton}
        </div>
        <div className="flex items-center gap-2">
          {ViewOptions}
          {extraActions}
          {AddButton}
        </div>
      </div>
    );
  }

  // ── Mobile : boutons déclencheurs + Drawer filtres + Dialog recherche ───

  // Composant de facette sous forme de liste de cases à cocher (mobile)
  const MobileFilterList = facetedFilters.map((filter) => {
    const column = table.getColumn(filter.columnId);
    const facets = column?.getFacetedUniqueValues?.();
    const singleSelect = filter.singleSelect ?? false;
    // Valeurs sélectionnées selon le mode
    const currentValues: string[] = disableLocalFilters
      ? (externalFilters?.[filter.columnId] ?? [])
      : ((column?.getFilterValue?.() as string[]) ?? []);
    const selectedValues = new Set(currentValues);

    return (
      <div key={filter.columnId} className="space-y-3">
        <p className="text-foreground/90 text-sm font-semibold">{filter.title}</p>
        <div className="space-y-1">
          {filter.options.map((option) => {
            const isSelected = selectedValues.has(option.value);
            const count = facets?.get(option.value) || 0;
            return (
              <label
                key={option.value}
                className={cn(
                  'border-muted/60 flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 transition-colors',
                  isSelected
                    ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30'
                    : 'hover:bg-muted/20',
                )}
              >
                {singleSelect ? (
                  <div
                    className={cn(
                      'flex size-4 items-center justify-center rounded-full border',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-input',
                    )}
                    onClick={() => {
                      const newValues = isSelected ? [] : [option.value];
                      handleFilterChange(filter.columnId, newValues);
                    }}
                  >
                    {isSelected && <div className="size-1.5 rounded-full bg-white" />}
                  </div>
                ) : (
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => {
                      const newSet = new Set(selectedValues);
                      if (isSelected) {
                        newSet.delete(option.value);
                      } else {
                        newSet.add(option.value);
                      }
                      const newValues = Array.from(newSet);
                      handleFilterChange(filter.columnId, newValues);
                    }}
                    className={cn(
                      'flex size-4 items-center justify-center rounded-[4px] border',
                      isSelected
                        ? 'bg-primary text-primary-foreground'
                        : 'border-input [&_svg]:invisible',
                    )}
                  >
                    {isSelected && <Check className="text-primary-foreground size-3.5" />}
                  </Checkbox>
                )}
                <div className="flex flex-1 items-center justify-between">
                  <span className="text-sm font-medium">{option.label}</span>
                  {count > 0 && (
                    <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                      {count}
                    </Badge>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </div>
    );
  });

  return (
    <>
      {/* Barre d'outils mobile */}
      <div className="flex items-center gap-2">
        {/* Bouton Recherche (ouvre un Dialog) */}
        <Button
          variant="outline"
          size="sm"
          className="h-10 gap-2 border-dashed"
          onClick={() => setSearchdrawerOpen(true)}
        >
          <Search className="h-4 w-4 text-emerald-700" />
          <span className="text-sm font-medium">
            {table.getColumn(searchColumn)?.getFilterValue() as string}
          </span>
          {(table.getColumn(searchColumn)?.getFilterValue() as string) && (
            <X
              className="text-muted-foreground hover:text-destructive ml-auto h-4 w-4"
              onClick={(e) => {
                e.stopPropagation();
                table.getColumn(searchColumn)?.setFilterValue('');
                setSearchdrawerOpen(false);
              }}
            />
          )}
        </Button>

        {/* Bouton Filtres (ouvre le Drawer principal) */}
        <Button
          variant="outline"
          size="sm"
          className="h-10 gap-2 border-dashed"
          onClick={() => setDrawerOpen(true)}
        >
          <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
          {activeFiltersCount > 0 && (
            <Badge className="ml-1 h-5 border-0 bg-emerald-100 px-1.5 text-xs text-emerald-700">
              {activeFiltersCount}
            </Badge>
          )}
        </Button>

        {extraActions}
        {AddButton}
      </div>

      {/* Dialog pour la recherche (mobile) */}
      <Drawer open={searchdrawerOpen} onOpenChange={setSearchdrawerOpen}>
        <DrawerContent className="rounded-t-2xl sm:max-w-md">
          <DrawerHeader>
            <DrawerTitle className="flex items-center gap-2 text-lg">
              <Search className="h-5 w-5 text-emerald-700" />
              Recherche
            </DrawerTitle>
          </DrawerHeader>

          <div className="px-4 py-4 pb-6">{SearchInput}</div>
        </DrawerContent>
      </Drawer>

      {/* Drawer principal pour les filtres (mobile) */}
      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerContent className="flex max-h-[85vh] flex-col rounded-t-3xl">
          <DrawerHeader className="shrink-0 pb-4 text-left">
            <DrawerTitle className="flex items-center gap-2 text-lg">
              <SlidersHorizontal className="h-5 w-5 text-emerald-700" />
              Filtres & options
            </DrawerTitle>
          </DrawerHeader>

          <ScrollArea className="flex-1 overflow-y-auto px-6 pb-6">
            <div className="space-y-6">
              {/* Facettes (liste de cases à cocher) */}
              {facetedFilters.length > 0 && <div className="space-y-5">{MobileFilterList}</div>}

              {/* Réinitialisation */}
              {ResetButton && <div>{ResetButton}</div>}

              <Separator />

              {/* Affichage des colonnes */}
              <div>
                <p className="text-muted-foreground mb-3 text-xs font-semibold uppercase tracking-wider">
                  Colonnes visibles
                </p>
                {ViewOptions}
              </div>

              {/* Actions additionnelles */}
              {extraActions && (
                <>
                  <Separator />
                  <div>
                    <p className="text-muted-foreground mb-3 text-xs font-semibold uppercase tracking-wider">
                      Actions
                    </p>
                    <div className="flex flex-wrap gap-2">{extraActions}</div>
                  </div>
                </>
              )}
            </div>
          </ScrollArea>

          <DrawerFooter className="border-border/40 border-t pt-4">
            <DrawerClose asChild>
              <Button className="h-11 w-full rounded-md bg-emerald-700 text-white hover:bg-emerald-800">
                Fermer
              </Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
