import type { ResourceRegistry } from '@/components/layout/resource-overlay';

import { CapabilityTypeDetails } from './details';

/** Fiche en lecture seule du référentiel global de capacités. */
export const capabilityTypesRegistry: ResourceRegistry = {
  'capability-types': {
    labelKey: 'integrations.capabilityTypes.singular',
    Details: CapabilityTypeDetails,
    allowCreate: false,
  },
};
