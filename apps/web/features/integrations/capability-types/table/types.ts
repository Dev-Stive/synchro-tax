import type { CapabilityTypesControllerListResponse } from '@workspace/contracts';

import type { DataTableProps } from '@/components/tables/types';

export type CapabilityType = CapabilityTypesControllerListResponse['items'][number];
export type CapabilityTypeColumnId = keyof CapabilityType | 'actions';

export type CapabilityTypesDataTableOptions = Omit<
  DataTableProps<CapabilityType, unknown>,
  | 'columns'
  | 'data'
  | 'getRowId'
  | 'initialColumnVisibility'
  | 'rowActions'
  | 'searchColumn'
  | 'facetedFilters'
  | 'externalFilters'
  | 'onFiltersChange'
  | 'disableLocalFilters'
  | 'disableLocalSearch'
  | 'searchValue'
  | 'onSearchChange'
  | 'onSearchKeyDown'
  | 'onAddClick'
  | 'onCreateNew'
  | 'canCreate'
  | 'addButtonText'
  | 'enableRowSelection'
  | 'enableDragAndDrop'
  | 'dragIdKey'
  | 'onReorder'
>;

export interface CapabilityTypeTableActions {
  onViewDetails: (capabilityType: CapabilityType) => void;
}

export interface CapabilityTypesTableProps extends CapabilityTypesDataTableOptions {
  data: CapabilityType[];
  actions: CapabilityTypeTableActions;
  selectedCategory: string | null;
  onCategoryChange: (category: string | null) => void;
  isLoading?: boolean;
  hiddenColumns?: readonly CapabilityTypeColumnId[];
}
