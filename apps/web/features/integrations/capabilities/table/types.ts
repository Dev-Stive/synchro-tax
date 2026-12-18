import type { CapabilityResponse } from '@workspace/contracts';

export interface IntegrationCapabilitiesTableActions {
  onEdit: (capability: CapabilityResponse) => void;
  onDelete: (capability: CapabilityResponse) => void;
  isMutating?: boolean;
}

export interface IntegrationCapabilitiesTableProps {
  data: CapabilityResponse[];
  actions: IntegrationCapabilitiesTableActions;
  isLoading?: boolean;
  onRowClick?: (capability: CapabilityResponse) => void;
}
