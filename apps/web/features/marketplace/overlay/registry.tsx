/**
 * Registres des ressources Marketplace prises en charge par l'overlay partagé.
 *
 * Le registre plateforme centralise les catégories globales et les types
 * produits globaux. Les identifiants des types produits sont leurs codes
 * stables, transmis au composant Details via `ResourceDetailsProps.id`.
 * L'espace organisationnel ne peut ni créer ni gérer les définitions
 * globales; il dispose uniquement des catégories de son organisation.
 *
 * Dépend de :
 *   - `CategoryDetails`, `CategoryForm` et `OrganizationCategoryDetails` ;
 *   - `ProductTypeDetails` et `ProductTypeForm` pour administrer les types et leurs attributs ;
 *   - `ResourceRegistry` pour le contrat de l'overlay.
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/admin/marketplace/layout.tsx` ;
 *   - le layout Marketplace organisationnel.
 */

import type { ResourceRegistry } from '@/components/layout/resource-overlay';

import { CategoryDetails, OrganizationCategoryDetails } from '../categories/details';
import { CategoryForm } from '../categories/form';
import { ProductTypeDetails } from '../product-types/details';
import { ProductTypeForm } from '../product-types/form';

/** Fiches et formulaires disponibles dans l'administration globale Marketplace. */
export const marketplaceGlobalRegistry: ResourceRegistry = {
  categories: {
    labelKey: 'marketplace.categories.singular',
    Details: CategoryDetails,
    Form: CategoryForm,
  },
  'product-types': {
    labelKey: 'marketplace.productTypes.singular',
    Details: ProductTypeDetails,
    Form: ProductTypeForm,
  },
};

/** Ressources consultables depuis l'espace Marketplace d'une organisation. */
export const marketplaceOrganizationRegistry: ResourceRegistry = {
  categories: {
    labelKey: 'marketplace.categories.singular',
    Details: OrganizationCategoryDetails,
  },
};
