/** Registry des overlays comptables de l’administration plateforme. */

import { ResourceRegistry } from '@/components/layout/resource-overlay';
import { AccountingCategoriesDetails } from '../categories/details';
import { AccountingCategoriesForm } from '../categories/form';
import { AccountPlansDetails } from '../../ledger/account-plans/details';
import { AccountPlansForm } from '../../ledger/account-plans/account-plans-form';

// ════════════════════════════════════════════════════════════════════════════
// REGISTRY
// ════════════════════════════════════════════════════════════════════════════

/**
 * Registry des référentiels et composants dédiés par ressource.
 */
export const accountingRegistry: ResourceRegistry = {
  categories: {
    labelKey: 'admin.reference.accountingCategories.singular',
    Details: AccountingCategoriesDetails,
    Form: AccountingCategoriesForm,
  },
  plans: {
    labelKey: 'admin.reference.accountPlans.singular',
    Details: AccountPlansDetails,
    Form: AccountPlansForm,
  },
};
