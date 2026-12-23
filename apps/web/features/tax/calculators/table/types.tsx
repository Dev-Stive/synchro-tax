import type {
  PlatformTaxCalculatorsControllerListQuery,
  PlatformTaxCalculatorsControllerListResponse,
} from '@workspace/contracts';

/** DTO row returned by the calculator catalog endpoint. */
export type TaxCalculatorRecord = PlatformTaxCalculatorsControllerListResponse['items'][number];

/** Navigation callback required by the read-only calculator table. */
export interface TaxCalculatorTableActions {
  onView: (code: string) => void;
}

/** Data, query state, and actions displayed by the remote catalog table. */
export interface TaxCalculatorsTableProps {
  data: TaxCalculatorRecord[];
  query: PlatformTaxCalculatorsControllerListQuery;
  nextCursor: PlatformTaxCalculatorsControllerListResponse['nextCursor'];
  isLoading: boolean;
  onQueryChange: (query: PlatformTaxCalculatorsControllerListQuery) => void;
  actions: TaxCalculatorTableActions;
}
