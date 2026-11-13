/**
 * @module tables/data-table-empty
 * @description
 * Composant d'état vide pour les tableaux de données.
 * Affiche un message, une icône, et des actions optionnelles.
 * Supporte la distinction entre "aucune donnée" et "aucun résultat après filtrage".
 *
 * @author Stive Junior
 * @version 1.0.0
 *
 * @example
 * ```tsx
 * <DataTableEmpty
 *   hasFilters
 *   onReset={() => setFilters({})}
 *   onCreateNew={() => navigate('/create')}
 *   canCreate
 * />
 * ```
 */

import * as React from 'react';
import { X, Plus, Search, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DataTableEmptyProps } from './types';

/**
 * État vide personnalisable pour les tableaux de données.
 * Utilisé par `DataTable` lorsque la liste est vide.
 */
export function DataTableEmpty<TData>({
  table,
  hasFilters = false,
  onCreateNew,
  canCreate = true,
  emptyDescription,
  EmptyIllustration,
  emptyIcon: Icon,
  EmptyActionIcon,
  emptyTitle,
  createButtonText = 'Créer',
  resetButtonText = 'Effacer les filtres',
  className,
  onResetFilters,
}: DataTableEmptyProps<TData>): React.JSX.Element {
  const defaultIcon = hasFilters ? Search : Inbox;
  const DisplayIcon = Icon ?? defaultIcon;
  const ActionIcon = EmptyActionIcon ?? Plus;

  const defaultTitle = hasFilters ? 'Aucun résultat trouvé' : 'Aucune donnée';
  const defaultDescription = hasFilters
    ? 'Modifiez ou supprimez vos filtres pour afficher plus de résultats.'
    : 'Les éléments créés apparaîtront ici.';

  return (
    <div
      className={cn('flex flex-col items-center justify-center px-4 py-12 text-center', className)}
    >
      {EmptyIllustration ? (
        <img
          src={EmptyIllustration}
          alt="Illustration"
          className="mx-auto mb-4 size-20 rounded-md object-contain"
        />
      ) : (
        <div className="mb-4 flex size-20 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/30">
          <DisplayIcon className="h-7 w-7 text-emerald-700 dark:text-emerald-400" />
        </div>
      )}

      <h3 className="mb-1 text-sm font-semibold">{emptyTitle ?? defaultTitle}</h3>
      <p className="text-muted-foreground max-w-xs text-xs">
        {hasFilters && (
          <span className="text-muted-foreground/80 mt-1 block">{defaultDescription}</span>
        )}
      </p>
      {!hasFilters && emptyDescription && (
        <p className="text-muted-foreground mt-1 max-w-xs text-xs">{emptyDescription}</p>
      )}
      <div className="mt-4 flex gap-2">
        {hasFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (onResetFilters) {
                onResetFilters();
              } else {
                table.resetColumnFilters();
              }
            }}
            className="gap-1 text-xs"
          >
            <X className="h-3.5 w-3.5" />
            {resetButtonText}
          </Button>
        )}
        {canCreate && onCreateNew && (
          <Button
            size="sm"
            onClick={onCreateNew}
            className="gap-1 bg-emerald-700 text-xs text-white hover:bg-emerald-800"
          >
            <ActionIcon className="h-3.5 w-3.5" />
            {createButtonText}
          </Button>
        )}
      </div>
    </div>
  );
}
