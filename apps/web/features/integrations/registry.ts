/**
 * Registre racine des fiches de la section Intégrations.
 *
 * Chaque feature possède son propre fichier de registre local
 * et la section les assemble ici. Les listes demeurent dans leurs pages; le
 * registre ne référence que les fiches et formulaires ouverts en overlay.
 *
 * Les clés correspondent aux segments de l'espace `/admin/integrations`.
 *
 * @module features/integrations/registry
 */
import type { ResourceRegistry } from '@/components/layout/resource-overlay';

import { capabilitiesRegistry } from './capabilities/registry';
import { capabilityTypesRegistry } from './capability-types/registry';

/** Registre plateforme agrégé pour les overlays locaux et transversaux. */
export const integrationRegistry: ResourceRegistry = {
  ...capabilitiesRegistry,
  ...capabilityTypesRegistry,
};
