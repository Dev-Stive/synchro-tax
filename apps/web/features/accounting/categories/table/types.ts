/**
 * @module reference/accounting-categories/table/types
 * @description Contrats UI de la liste plateforme des catégories comptables.
 *
 * Les données de catégorie et les paramètres de requête proviennent des
 * contrats OpenAPI. Ce module n'ajoute que le vocabulaire local des filtres,
 * des callbacks de ligne et des props du tableau.
 *
 * Utilisé par `columns.tsx`, `table.tsx` et la page de liste.
 */

import type {
  AccountingCategoryResponse,
  PlatformAccountingCategoriesControllerListQuery,
} from '@workspace/contracts';

/** Nature métier d'une catégorie comptable. */
export type AccountingCategoryKind = AccountingCategoryResponse['kind'];

/** Portée choisie dans l'administration plateforme. */
export type AccountingCategoryScopeKind = 'system' | 'organization';

/** Ligne du tableau, incluant le nom d'organisation enrichi par l'API plateforme. */
export type AccountingCategoryRow = AccountingCategoryResponse;

/**
 * Query contrôlée du tableau.
 *
 * `isActive` est sérialisé sous forme de chaîne car les paramètres HTTP
 * générés par OpenAPI sont textuels.
 */
export type AccountingCategoriesTableQuery = Omit<
  PlatformAccountingCategoriesControllerListQuery,
  'kind' | 'scopeKind' | 'isActive'
> & {
  kind?: AccountingCategoryKind;
  scopeKind?: AccountingCategoryScopeKind;
  isActive?: 'true' | 'false';
};

/** Actions disponibles pour chaque catégorie. */
export interface AccountingCategoryRowActions {
  /** Ouvre les détails de la catégorie. */
  onViewDetails?: (category: AccountingCategoryRow) => void;
  /** Ouvre l'édition de la catégorie. */
  onEdit?: (category: AccountingCategoryRow) => void;
  /** Demande confirmation avant suppression. */
  onDelete?: (category: AccountingCategoryRow) => void;
}

/** Props prop-driven du tableau des catégories comptables. */
export interface AccountingCategoriesTableProps {
  /** Page de catégories déjà chargée par le parent. */
  data: AccountingCategoryRow[];
  /** Filtres et curseur actuels. */
  query: AccountingCategoriesTableQuery;
  /** Curseur opaque de la page suivante, ou `null` en fin de liste. */
  nextCursor: string | null;
  /** Charge initiale ou rechargement en cours. */
  isLoading?: boolean;
  /** Remplace les filtres et le curseur détenus par le parent. */
  onQueryChange: (query: AccountingCategoriesTableQuery) => void;
  /** Actions du menu contextuel. */
  actions?: AccountingCategoryRowActions;
  /** Ouvre le formulaire de création. */
  onCreateClick?: () => void;
  /** Ouvre les détails au clic sur une ligne. */
  onRowClick?: (category: AccountingCategoryRow) => void;
  /** Nombre de lignes squelette pendant le chargement. */
  skeletonRows?: number;
}
