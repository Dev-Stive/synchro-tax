// src/components/tables/data-table-pagination.tsx

/**
 * @module tables/data-table-pagination
 * @description Contrôles de pagination pour le tableau
 */

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import type { DataTablePaginationProps } from './types';

/**
 * Affiche les contrôles de pagination (nombre de lignes par page, numéro de page, navigation).
 */
export function DataTablePagination<TData>({
  table,
  pageSizeOptions = [5, 10, 20, 30, 40, 50],
  pageCount: apiPageCount,
  pageIndex: apiPageIndex = 0,
  pageSize: apiPageSize,
  totalRows: apiTotalRows,
  onPageChange,
  onPageSizeChange,
}: DataTablePaginationProps<TData>) {
  const isMobile = useIsMobile();

  const isLocal = !!table;
  const pageIndex = isLocal ? table.getState().pagination.pageIndex : apiPageIndex;
  const pageSize = isLocal ? table.getState().pagination.pageSize : (apiPageSize ?? 10);
  const pageCount = isLocal ? table.getPageCount() : (apiPageCount ?? 1);
  const totalRows = isLocal ? table.getFilteredRowModel().rows.length : apiTotalRows;

  const canPrevious = pageIndex > 0;
  const canNext = pageIndex < pageCount - 1;

  const handlePageChange = (newIndex: number) => {
    if (isLocal) {
      table.setPageIndex(newIndex);
    } else {
      onPageChange?.(newIndex);
    }
  };

  const handlePageSizeChange = (newSize: string) => {
    const size = Number(newSize);
    if (isLocal) {
      table.setPageSize(size);
    } else {
      onPageSizeChange?.(size);
    }
  };

  if (!isLocal && !onPageChange) return null;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 px-2 sm:flex-row sm:items-center sm:justify-between',
        isMobile ? 'text-xs' : 'text-sm',
      )}
    >
      {/* Info sélection / total */}
      {isLocal && (
        <div className="text-muted-foreground flex-1">
          {table.getFilteredSelectedRowModel().rows.length} sur {totalRows} ligne(s)
          sélectionnée(s).
        </div>
      )}
      {!isLocal && totalRows !== undefined && (
        <div className="text-muted-foreground flex-1">
          {totalRows} résultat{totalRows !== 1 && 's'} au total.
        </div>
      )}

      <div
        className={cn(
          'flex items-center gap-x-6 gap-y-2',
          isMobile ? 'flex-wrap justify-center' : 'lg:space-x-8',
        )}
      >
        {/* Sélecteur lignes par page (masqué sur mobile) */}
        {!isMobile && (
          <div className="flex items-center space-x-2">
            <p className="whitespace-nowrap text-sm font-medium">Lignes par page</p>
            <Select value={`${pageSize}`} onValueChange={handlePageSizeChange}>
              <SelectTrigger className="h-8 w-[70px]">
                <SelectValue placeholder={pageSize} />
              </SelectTrigger>
              <SelectContent side="top">
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={`${size}`}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Compteur de page */}
        <div className="flex items-center justify-center whitespace-nowrap text-sm font-medium">
          Page {pageIndex + 1} / {pageCount}
        </div>

        {/* Navigation */}
        <div className="flex items-center space-x-1">
          {/* Première page (caché sur mobile) */}
          {!isMobile && (
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => handlePageChange(0)}
              disabled={!canPrevious}
            >
              <span className="sr-only">Première page</span>
              <ChevronsLeft className="h-4 w-4" />
            </Button>
          )}

          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => handlePageChange(pageIndex - 1)}
            disabled={!canPrevious}
          >
            <span className="sr-only">Page précédente</span>
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => handlePageChange(pageIndex + 1)}
            disabled={!canNext}
          >
            <span className="sr-only">Page suivante</span>
            <ChevronRight className="h-4 w-4" />
          </Button>

          {!isMobile && (
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => handlePageChange(pageCount - 1)}
              disabled={!canNext}
            >
              <span className="sr-only">Dernière page</span>
              <ChevronsRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
