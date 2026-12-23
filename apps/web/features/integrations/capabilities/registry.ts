/**
 * Registre local de la ressource capacité.
 *
 * La page conserve sa table et sa pagination; ce registre fournit uniquement
 * les composants de fiche/formulaire à l'overlay de la section Intégrations.
 * La clé correspond au segment de route `capabilities`.
 *
 * @module features/integrations/capabilities/registry
 */
import type { ResourceRegistry } from '@/components/layout/resource-overlay';

import { IntegrationCapabilityDetails } from './detail';
import { IntegrationCapabilityForm } from './form';

/** Configuration overlay des capacités plateforme. */
export const capabilitiesRegistry: ResourceRegistry = {
  capabilities: {
    labelKey: 'integrations.capabilities.singular',
    Details: IntegrationCapabilityDetails,
    Form: IntegrationCapabilityForm,
  },
};
