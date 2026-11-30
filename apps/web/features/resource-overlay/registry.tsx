import type { ResourceRegistry } from '@/components/layout/resource-overlay';

import { accessControlRegistry } from '@/features/access/overlay/registry';
import { accountingRegistry } from '@/features/accounting/overlay/registry';
import { authRegistry } from '@/features/auth/overlay/registry';
import { organizationsRegistry } from '@/features/organizations/overlay/registry';
import { referenceRegistry } from '@/features/reference/overlay/registry';

function namespaceRegistry(namespace: string, registry: ResourceRegistry): ResourceRegistry {
  return Object.fromEntries(
    Object.entries(registry).map(([resource, config]) => [`${namespace}.${resource}`, config]),
  );
}

/** Ressources avec une fiche enregistrée pouvant être ouvertes depuis toute route authentifiée. */
export const foreignResourceRegistry: ResourceRegistry = {
  ...namespaceRegistry('access', accessControlRegistry),
  ...namespaceRegistry('accounting', accountingRegistry),
  ...namespaceRegistry('auth', authRegistry),
  ...namespaceRegistry('organizations', organizationsRegistry),
  ...namespaceRegistry('reference', referenceRegistry),
};
