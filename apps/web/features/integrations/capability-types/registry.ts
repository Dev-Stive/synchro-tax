import type { ResourceRegistry } from '@/components/layout/resource-overlay';

import { CapabilityTypeDetails } from './details';

/** Fiche en lecture seule du référentiel global de capacités. */
export const capabilityTypesRegistry: ResourceRegistry = {
  'integrations.capabilityTypes': {
    labelKey: 'integrations.capabilityTypes.singular' as never,
    Details: CapabilityTypeDetails,
    allowCreate: false,
  },
};
