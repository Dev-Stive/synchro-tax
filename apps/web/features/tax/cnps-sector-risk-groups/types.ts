import type {
  PlatformCnpsSectorRiskGroupsControllerCreateBody,
  PlatformCnpsSectorRiskGroupsControllerListResponse,
  PlatformCnpsSectorRiskGroupsControllerUpdateBody,
} from '@workspace/contracts';

/** Sector row returned by the country-scoped CNPS API. */
export type CnpsSectorRiskGroup =
  PlatformCnpsSectorRiskGroupsControllerListResponse['items'][number];

/** Validated fields accepted when adding a CNPS sector. */
export type CreateCnpsSectorRiskGroupInput = PlatformCnpsSectorRiskGroupsControllerCreateBody;

/** Editable fields accepted for an existing CNPS sector. */
export type UpdateCnpsSectorRiskGroupInput = PlatformCnpsSectorRiskGroupsControllerUpdateBody;

/** Actions exposed for each row in the CNPS sector table. */
export interface CnpsSectorRiskGroupTableActions {
  onView: (record: CnpsSectorRiskGroup) => void;
  onEdit: (record: CnpsSectorRiskGroup) => void;
  onDelete: (record: CnpsSectorRiskGroup) => void;
}
