// src/components/tables/data-table-faceted-filter.tsx

/**
 * @module tables/data-table-faceted-filter
 * @description Filtre à facettes pour les colonnes
 */

import { Check, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import type { DataTableFacetedFilterProps } from './types';
import { useEffect, useState } from 'react';

/**
 * Filtre à facettes pour une colonne donnée.
 * Permet de sélectionner plusieurs valeurs et affiche un résumé des sélections.
 */
export function DataTableFacetedFilter<TData, TValue>({
  column,
  title,
  options,
  onFacetChange,
  selectedValues: controlledSelectedValues,
  singleSelect = false,
}: DataTableFacetedFilterProps<TData, TValue>) {
  // En l'absence de colonne, on fonctionne uniquement avec les props sélectionnées
  const facets = column?.getFacetedUniqueValues?.();

  const [internalSelected, setInternalSelected] = useState<Set<string>>(() => {
    if (controlledSelectedValues) return new Set(controlledSelectedValues);
    if (column) {
      const filterValue = column.getFilterValue?.();
      return new Set(Array.isArray(filterValue) ? filterValue : []);
    }
    return new Set();
  });

  // Synchroniser lorsque la prop contrôlée change
  useEffect(() => {
    if (controlledSelectedValues !== undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInternalSelected(new Set(controlledSelectedValues));
    } else if (column) {
      const filterValue = column.getFilterValue?.();
      setInternalSelected(new Set(Array.isArray(filterValue) ? filterValue : []));
    }
  }, [controlledSelectedValues, column]);

  const handleSelect = (value: string, isSelected: boolean) => {
    if (singleSelect) {
      const newValues = isSelected ? [] : [value];
      setInternalSelected(new Set(newValues));
      onFacetChange?.(newValues);
      column?.setFilterValue?.(newValues.length ? newValues : undefined);
    } else {
      const newSet = new Set(internalSelected);
      if (isSelected) {
        newSet.delete(value);
      } else {
        newSet.add(value);
      }
      const newValues = Array.from(newSet);
      setInternalSelected(newSet);
      onFacetChange?.(newValues);
      column?.setFilterValue?.(newValues.length ? newValues : undefined);
    }
  };

  const clearAll = () => {
    setInternalSelected(new Set());
    onFacetChange?.([]);
    column?.setFilterValue?.(undefined);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-10 border-dashed">
          <SlidersHorizontal className="mr-2 h-4 w-4" />
          {title}
          {internalSelected.size > 0 && (
            <>
              <Separator orientation="vertical" className="mx-2 h-full" />
              <Badge variant="secondary" className="rounded-sm px-1 font-normal lg:hidden">
                {internalSelected.size}
              </Badge>
              <div className="hidden gap-1 lg:flex">
                {singleSelect ? (
                  (() => {
                    const selected = options.find((opt) => internalSelected.has(opt.value));
                    return selected ? (
                      <Badge variant="secondary" className="rounded-sm px-1 font-normal">
                        {selected.label}
                      </Badge>
                    ) : null;
                  })()
                ) : internalSelected.size > 2 ? (
                  <Badge variant="secondary" className="rounded-sm px-1 font-normal">
                    {internalSelected.size} sélectionnés
                  </Badge>
                ) : (
                  options
                    .filter((opt) => internalSelected.has(opt.value))
                    .map((opt) => (
                      <Badge
                        variant="secondary"
                        key={opt.value}
                        className="rounded-sm px-1 font-normal"
                      >
                        {opt.label}
                      </Badge>
                    ))
                )}
              </div>
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>Aucun résultat.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isSelected = internalSelected.has(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    onSelect={() => handleSelect(option.value, isSelected)}
                    showCheckIcon={false}
                  >
                    <div
                      className={cn(
                        'flex size-4 items-center justify-center border',
                        singleSelect ? 'rounded-full' : 'rounded-[4px]',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input [&_svg]:invisible',
                      )}
                    >
                      {singleSelect ? (
                        <div
                          className={cn(
                            'size-1.5 rounded-full',
                            isSelected ? 'bg-white' : 'bg-transparent',
                          )}
                        />
                      ) : (
                        <Check className="text-primary-foreground size-3.5" />
                      )}
                    </div>
                    {option.icon && <option.icon className="text-muted-foreground size-4" />}
                    <span>{option.label}</span>
                    {facets?.get?.(option.value) != null && (
                      <span className="text-muted-foreground ml-auto flex size-4 items-center justify-center font-mono text-xs">
                        {facets.get(option.value)}
                      </span>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {internalSelected.size > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem onSelect={clearAll} className="justify-center text-center">
                    Effacer les filtres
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
