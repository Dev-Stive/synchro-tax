'use client';

/**
 * @module tables/data-table-faceted-filter
 * @description Filtre multisélection ou sélection unique avec compteurs de facettes.
 */

import { useState } from 'react';
import { CheckIcon, SlidersHorizontalIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { cn } from '@workspace/ui/lib/utils';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@workspace/ui/components/command';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/components/popover';
import { Separator } from '@workspace/ui/components/separator';
import type { DataTableFacetedFilterProps } from './types';

/**
 * Affiche un filtre à facettes. Le composant peut piloter directement une
 * colonne TanStack, ou être contrôlé par des valeurs externes pour un filtrage
 * distant.
 *
 * @template TData Type des objets de ligne.
 * @template TValue Type des valeurs de la colonne filtrée.
 * @param props Colonne optionnelle, options disponibles et état/callbacks de filtre.
 * @returns Le bouton de filtre et son menu de sélection.
 */
export function DataTableFacetedFilter<TData, TValue>({
  column,
  title,
  options,
  onFacetChange,
  selectedValues: controlledSelectedValues,
  singleSelect = false,
}: DataTableFacetedFilterProps<TData, TValue>) {
  const t = useTranslations('tables');
  const facets = column?.getFacetedUniqueValues();
  const columnFilterValue = column?.getFilterValue();
  const columnSelectedValues = Array.isArray(columnFilterValue)
    ? columnFilterValue.filter((value): value is string => typeof value === 'string')
    : [];
  const [uncontrolledSelected, setUncontrolledSelected] = useState<Set<string>>(() => new Set());
  const internalSelected = new Set(
    controlledSelectedValues ?? (column ? columnSelectedValues : uncontrolledSelected),
  );

  const applySelection = (values: string[]) => {
    if (controlledSelectedValues === undefined && !column) {
      setUncontrolledSelected(new Set(values));
    }
    onFacetChange?.(values);
    if (controlledSelectedValues === undefined) {
      column?.setFilterValue(values.length ? values : undefined);
    }
  };

  const handleSelect = (value: string, isSelected: boolean) => {
    if (singleSelect) {
      applySelection(isSelected ? [] : [value]);
      return;
    }

    const next = new Set(internalSelected);
    if (isSelected) next.delete(value);
    else next.add(value);
    applySelection([...next]);
  };

  const clearAll = () => applySelection([]);
  const trigger = (
    <Button variant="outline" size="sm" className="h-8 border-dashed">
      <HugeiconsIcon icon={SlidersHorizontalIcon} className="mr-2 size-4" aria-hidden="true" />
      {title}
      {internalSelected.size > 0 && (
        <>
          <Separator orientation="vertical" className="mx-2 h-full" />
          <Badge variant="secondary" className="rounded-sm px-1 font-normal lg:hidden">
            {internalSelected.size}
          </Badge>
          <div className="hidden gap-1 lg:flex">
            {singleSelect ? (
              options
                .filter((option) => internalSelected.has(option.value))
                .slice(0, 1)
                .map((option) => (
                  <Badge
                    variant="secondary"
                    key={option.value}
                    className="rounded-sm px-1 font-normal"
                  >
                    {option.label}
                  </Badge>
                ))
            ) : internalSelected.size > 2 ? (
              <Badge variant="secondary" className="rounded-sm px-1 font-normal">
                {t('selectedCount', { count: internalSelected.size })}
              </Badge>
            ) : (
              options
                .filter((option) => internalSelected.has(option.value))
                .map((option) => (
                  <Badge
                    variant="secondary"
                    key={option.value}
                    className="rounded-sm px-1 font-normal"
                  >
                    {option.label}
                  </Badge>
                ))
            )}
          </div>
        </>
      )}
    </Button>
  );

  return (
    <Popover>
      <PopoverTrigger render={trigger} />
      <PopoverContent className="w-50 p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>{t('noOptions')}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = internalSelected.has(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    onSelect={() => handleSelect(option.value, isSelected)}
                    asChild
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-4 shrink-0 items-center justify-center border',
                          singleSelect ? 'rounded-full' : 'rounded-lg',
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input',
                        )}
                      >
                        {isSelected &&
                          (singleSelect ? (
                            <span className="size-1.5 rounded-full bg-white" />
                          ) : (
                            <HugeiconsIcon icon={CheckIcon} className="size-3" aria-hidden="true" />
                          ))}
                      </span>
                      {option.icon && (
                        <HugeiconsIcon
                          icon={option.icon}
                          className="text-muted-foreground size-4"
                          aria-hidden="true"
                        />
                      )}
                      <span>{option.label}</span>
                      {facets?.get(option.value) != null && (
                        <span className="text-muted-foreground ml-auto flex size-4 items-center justify-center font-mono text-xs">
                          {facets.get(option.value)}
                        </span>
                      )}
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {internalSelected.size > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem onSelect={clearAll} className="justify-center text-center">
                    {t('clearFilters')}
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
