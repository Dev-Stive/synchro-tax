/**
 * Registre des parcours de consultation d'une organisation dans
 * l'administration plateforme.
 *
 * Les sept parcours historiques restent à leur URL actuelle. Les autres
 * ressources ont une route frontend préparée, mais leur contenu attend une
 * lecture explicitement autorisée pour les rôles plateforme.
 */

import {
  BookOpen01Icon,
  Building03Icon,
  CalculatorIcon,
  FileValidationIcon,
  FingerprintScanIcon,
  Mail01Icon,
  Shield01Icon,
  UserMultiple02Icon,
  Wallet02Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

export const ORGANIZATION_RESOURCE_GROUPS = [
  {
    key: 'identity',
    section: 'organization',
    routeMode: 'existing',
    icon: Building03Icon,
    feature: 'features/organizations',
    resources: ['verifications', 'identifiers', 'fiscal-years'],
  },
  {
    key: 'access',
    section: 'organization',
    routeMode: 'existing',
    icon: Shield01Icon,
    feature: 'features/organizations',
    resources: ['memberships', 'invitations', 'roles', 'grants'],
  },
  {
    key: 'accounting',
    section: 'finance',
    routeMode: 'planned',
    icon: CalculatorIcon,
    feature: 'features/accounting',
    resources: [
      'accounting-categories',
      'accounting-periods',
      'accounting-entries',
      'business-parties',
      'documents',
      'document-links',
      'document-timestamps',
      'document-sequences',
    ],
  },
  {
    key: 'invoicing',
    section: 'finance',
    routeMode: 'planned',
    icon: Wallet02Icon,
    feature: 'features/invoicing',
    resources: [
      'invoices',
      'invoice-lines',
      'invoice-payments',
      'invoice-deliveries',
      'customer-advances',
      'advance-applications',
      'credit-note-applications',
    ],
  },
  {
    key: 'tax',
    section: 'finance',
    routeMode: 'planned',
    icon: FileValidationIcon,
    feature: 'features/tax',
    resources: [
      'organization-regime-assignments',
      'organization-obligations',
      'tax-calculations',
      'tax-calculation-entries',
    ],
  },
  {
    key: 'declarations',
    section: 'finance',
    routeMode: 'planned',
    icon: FileValidationIcon,
    feature: 'features/declarations',
    resources: ['declaration-cases', 'declaration-events', 'declaration-review-flags'],
  },
  {
    key: 'payments',
    section: 'finance',
    routeMode: 'planned',
    icon: Wallet02Icon,
    feature: 'features/payments',
    resources: ['payment-attempts', 'payment-events', 'payment-receipts'],
  },
  {
    key: 'ledger',
    section: 'finance',
    routeMode: 'planned',
    icon: BookOpen01Icon,
    feature: 'features/ledger',
    resources: [
      'ledger-accounts',
      'accounting-category-accounts',
      'journals',
      'journal-entries',
      'journal-lines',
    ],
  },
  {
    key: 'treasury',
    section: 'finance',
    routeMode: 'planned',
    icon: Wallet02Icon,
    feature: 'features/treasury',
    resources: ['financial-accounts', 'account-transactions', 'import-batches', 'import-rows'],
  },
  {
    key: 'payroll',
    section: 'finance',
    routeMode: 'planned',
    icon: UserMultiple02Icon,
    feature: 'features/payroll',
    resources: ['employees', 'payroll-runs', 'payroll-lines'],
  },
  {
    key: 'marketplace',
    section: 'operations',
    routeMode: 'planned',
    icon: Building03Icon,
    feature: 'features/marketplace',
    resources: [
      'product-categories',
      'catalog-items',
      'catalog-item-images',
      'catalog-item-attribute-values',
      'product-type-suggestions',
    ],
  },
  {
    key: 'integrations',
    section: 'operations',
    routeMode: 'planned',
    icon: FingerprintScanIcon,
    feature: 'features/integrations',
    resources: ['integration-routes', 'integration-subscriptions'],
  },
  {
    key: 'apps',
    section: 'operations',
    routeMode: 'planned',
    icon: BookOpen01Icon,
    feature: 'features/app-platform',
    resources: [
      'app-listings',
      'app-installations',
      'app-installation-events',
      'app-access-tokens',
      'oauth-authorization-codes',
      'webhook-subscriptions',
      'webhook-deliveries',
      'metafield-definitions',
      'metafield-values',
      'app-subscriptions',
    ],
  },
  {
    key: 'audit',
    section: 'oversight',
    routeMode: 'planned',
    icon: FileValidationIcon,
    feature: 'features/audit',
    resources: ['audit-events'],
  },
  {
    key: 'support',
    section: 'oversight',
    routeMode: 'planned',
    icon: Mail01Icon,
    feature: 'features/support',
    resources: ['support-tickets', 'support-ticket-messages'],
  },
  {
    key: 'notifications',
    section: 'oversight',
    routeMode: 'planned',
    icon: Mail01Icon,
    feature: 'features/notifications',
    resources: ['notifications', 'notification-deliveries'],
  },
] as const satisfies ReadonlyArray<{
  key: string;
  section: string;
  routeMode: 'existing' | 'planned';
  icon: IconSvgElement;
  feature: string;
  resources: readonly string[];
}>;

export type OrganizationResourceGroupKey = (typeof ORGANIZATION_RESOURCE_GROUPS)[number]['key'];
export type OrganizationResourceId =
  (typeof ORGANIZATION_RESOURCE_GROUPS)[number]['resources'][number];
export type OrganizationResourceSection = (typeof ORGANIZATION_RESOURCE_GROUPS)[number]['section'];

export const ORGANIZATION_RESOURCE_SECTIONS = [
  { key: 'organization', groups: ['identity', 'access'] },
  {
    key: 'finance',
    groups: [
      'accounting',
      'invoicing',
      'tax',
      'declarations',
      'payments',
      'ledger',
      'treasury',
      'payroll',
    ],
  },
  { key: 'operations', groups: ['marketplace', 'integrations', 'apps'] },
  { key: 'oversight', groups: ['audit', 'support', 'notifications'] },
] as const satisfies ReadonlyArray<{
  key: OrganizationResourceSection;
  groups: readonly OrganizationResourceGroupKey[];
}>;

/**
 * Construit l'URL de l'organisation sans déplacer les sept pages plateforme
 * déjà en service.
 */
export function organizationScopedResourceHref(
  organizationId: string,
  resourceId: OrganizationResourceId,
): string {
  const group = ORGANIZATION_RESOURCE_GROUPS.find((candidate) =>
    candidate.resources.some((resource) => resource === resourceId),
  );

  if (!group) {
    throw new Error(`Ressource d'organisation inconnue : ${resourceId}`);
  }

  const base = `/admin/organizations/${encodeURIComponent(organizationId)}`;

  if (group.routeMode === 'existing') {
    return `${base}/${resourceId}`;
  }

  return `${base}/${group.section}/${group.key}/${resourceId}`;
}

/**
 * Résout une ressource planifiée depuis les segments de route Next.js.
 */
export function findPlannedOrganizationResource(
  section: string,
  groupKey: string,
  resourceId: string,
) {
  const group = ORGANIZATION_RESOURCE_GROUPS.find(
    (candidate) =>
      candidate.routeMode === 'planned' &&
      candidate.section === section &&
      candidate.key === groupKey &&
      candidate.resources.some((resource) => resource === resourceId),
  );

  if (!group) {
    return undefined;
  }

  return {
    group,
    resourceId: resourceId as OrganizationResourceId,
  };
}

export function findOrganizationResourceGroup(groupKey: OrganizationResourceGroupKey) {
  return ORGANIZATION_RESOURCE_GROUPS.find((group) => group.key === groupKey);
}

export function findOrganizationResource(resourceId: OrganizationResourceId) {
  return ORGANIZATION_RESOURCE_GROUPS.find((group) =>
    group.resources.some((resource) => resource === resourceId),
  );
}
