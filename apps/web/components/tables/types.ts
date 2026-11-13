// src/components/tables/types.ts

/* eslint-disable @typescript-eslint/no-explicit-any */
import type { ColumnDef, Table } from '@tanstack/react-table';
import type { LucideIcon } from 'lucide-react';
import type React from 'react';

/**
 * Option de filtre facetté
 */
export interface FacetedFilterOption {
  /** Libellé affiché */
  label: string;
  /** Valeur de filtrage */
  value: any;
  /** Icône optionnelle */
  icon?: React.ComponentType<{ className?: string }>;
}

/**
 * Configuration d'un filtre facetté
 */
export interface FacetedFilterConfig {
  /** Identifiant de la colonne cible */
  columnId: string;
  /** Titre du filtre */
  title: string;
  /** Liste des options */
  options: FacetedFilterOption[];
  /** Mode sélection unique (radio) au lieu de multi-sélection (checkbox) */
  singleSelect?: boolean;
}

/**
 * Props de la barre d'outils
 * @template TData - Type des données de la table
 */
export interface DataTableToolbarProps<TData> {
  /** Instance de la table TanStack */
  table: Table<TData>;
  /** Colonne utilisée pour la recherche textuelle (défaut: 'title') */
  searchColumn?: string;
  /** Placeholder du champ de recherche */
  searchPlaceholder?: string;
  /** Filtres facettés à afficher */
  facetedFilters?: FacetedFilterConfig[];
  /** Texte du bouton d'ajout */
  addButtonText?: string;
  /** Action du bouton d'ajout */
  onAddClick?: () => void;
  /** Actions supplémentaires (éléments React) */
  extraActions?: React.ReactNode;

  // ── Mode recherche externe  ──────────────────────
  /** Valeur contrôlée de la recherche (pour mode distant) */
  searchValue?: string;
  /** Callback lorsque la valeur de recherche change */
  onSearchChange?: (value: string) => void;
  /** Callback lors de l’appui sur une touche (ex: Enter pour déclencher la recherche) */
  onSearchKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  /** Désactive la recherche locale via TanStack Table (obligatoire en mode distant) */
  disableLocalSearch?: boolean;

  // ── Mode filtres externes (optionnel) ───────────────────────
  /** État courant des filtres (pour refléter l’état externe) */
  externalFilters?: Record<string, string[]>;
  /** Callback lorsque les filtres changent */
  onFiltersChange?: (filters: Record<string, string[]>) => void;
  /** Désactive les filtres locaux via TanStack Table */
  disableLocalFilters?: boolean;

  /** Callback pour réinitialiser les filtres (prioritaire sur table.resetColumnFilters) */
  onResetFilters?: () => void;
}

/**
 * Props des options d'affichage des colonnes
 */
export interface DataTableViewOptionsProps<TData> {
  /** Instance de la table */
  table: Table<TData>;
}

/**
 * Props de la pagination
 */
export interface DataTablePaginationProps<TData> {
  /** Instance de la table TanStack (mode local) */
  table?: Table<TData>;
  /** Options de tailles de page */
  pageSizeOptions?: number[];

  /** Nombre total de pages (requis en mode distant) */
  pageCount?: number;
  /** Index de la page courante (0‑based) */
  pageIndex?: number;
  /** Nombre de lignes par page */
  pageSize?: number;
  /** Nombre total d’enregistrements */
  totalRows?: number;
  /** Callback changement de page */
  onPageChange?: (pageIndex: number) => void;
  /** Callback changement de taille de page */
  onPageSizeChange?: (size: number) => void;
}

/**
 * Props de l'en-tête de colonne avec tri
 */
export interface DataTableColumnHeaderProps<TData, TValue> {
  /** Colonne concernée */
  column: ColumnDef<TData, TValue> & {
    getIsSorted?: () => string | false;
    toggleSorting?: (desc: boolean) => void;
    getCanSort?: () => boolean;
    toggleVisibility?: (visible: boolean) => void;
  };
  /** Titre affiché */
  title: string;
  /** Icône */
  icon?: React.ComponentType<{ className?: string }>;
  /** Classes CSS additionnelles */
  className?: string;
}

/**
 * Props du filtre facetté
 */
export interface DataTableFacetedFilterProps<TData, TValue> {
  /** Colonne concernée (optionnelle) */
  column?: ColumnDef<TData, TValue> & {
    getFilterValue?: () => any;
    setFilterValue?: (value: any) => void;
    getFacetedUniqueValues?: () => Map<any, number>;
  };
  /** Titre du filtre */
  title?: string;
  /** Options disponibles */
  options: FacetedFilterOption[];
  /** Callback appelé avec la liste des valeurs sélectionnées (mode distant) */
  onFacetChange?: (values: string[]) => void;
  /** Valeurs sélectionnées contrôlées (mode distant) */
  selectedValues?: string[];
  /** Mode sélection unique (radio) au lieu de multi-sélection */
  singleSelect?: boolean;
}

export interface CustomRowAction<TData> {
  label: string;
  className?: string;
  icon?: React.ReactNode;
  onClick?: (row: TData) => void; // optionnel si sous-menu
  /** Sous‑menu imbriqué (ex: formats d’export). Si présent, `onClick` est ignoré. */
  submenu?: CustomRowAction<TData>[];
}

/**
 * Configuration des actions de ligne
 */
export interface RowActionsConfig<TData> {
  /** Action d'édition */
  onEdit?: (row: TData) => void;
  /** Action de suppression */
  onDelete?: (row: TData) => void;
  /** Action de duplication */
  onDuplicate?: (row: TData) => void;
  /** Actions personnalisées supplémentaires */
  customActions?: CustomRowAction<TData>[];
}

/**
 * Props du composant d'actions de ligne
 */
export interface DataTableRowActionsProps<TData> {
  /** Ligne concernée */
  row: TData;
  /** Configuration des actions */
  actions?: RowActionsConfig<TData>;
}

/**
 * Props du composant principal DataTable
 * @template TData - Type des données
 * @template TValue - Type des valeurs (générique)
 */

/**
 * Props du composant principal DataTable.
 * Étend les props des composants internes pour éviter la redondance.
 */
export interface DataTableProps<TData, TValue>
  // Props de la barre d'outils (recherche, facettes, bouton d'ajout, actions)
  extends
    Pick<
      DataTableToolbarProps<TData>,
      | 'searchColumn'
      | 'searchPlaceholder'
      | 'facetedFilters'
      | 'addButtonText'
      | 'onAddClick'
      | 'extraActions'
      | 'searchValue'
      | 'onSearchChange'
      | 'onSearchKeyDown'
      | 'disableLocalSearch'
      | 'externalFilters'
      | 'onFiltersChange'
      | 'disableLocalFilters'
    >,
    // Props de la pagination (options, mode distant)
    Pick<
      DataTablePaginationProps<TData>,
      | 'pageSizeOptions'
      | 'pageCount'
      | 'pageIndex'
      | 'pageSize'
      | 'totalRows'
      | 'onPageChange'
      | 'onPageSizeChange'
    >,
    // Props de l'état vide (icône, messages, boutons)
    Pick<
      DataTableEmptyProps<TData>,
      | 'emptyIcon'
      | 'emptyMessage'
      | 'emptyDescription'
      | 'EmptyIllustration'
      | 'emptyTitle'
      | 'onCreateNew'
      | 'EmptyActionIcon'
      | 'createButtonText'
      | 'resetButtonText'
    > {
  /** Colonnes définies par l'utilisateur */
  columns: ColumnDef<TData, TValue>[];
  /** Données à afficher */
  data: TData[];
  /** Classes CSS additionnelles */
  className?: string;
  /** Activer la sélection des lignes */
  enableRowSelection?: boolean;
  /** Activer la pagination */
  enablePagination?: boolean;
  /** Activer la barre d'outils */
  enableToolbar?: boolean;
  /** Activer le glisser-déposer pour réordonner les lignes */
  enableDragAndDrop?: boolean;
  /** Taille de page par défaut */
  defaultPageSize?: number;
  /** Actions sur les lignes (éditer, supprimer, etc.) */
  rowActions?: RowActionsConfig<TData>;
  /** État initial de visibilité des colonnes */
  initialColumnVisibility?: Record<string, boolean>;
  /** État de chargement */
  isLoading?: boolean;
  /** Nombre de lignes skeleton à afficher */
  skeletonRows?: number;
  /** Fonction appelée lorsque l'ordre des lignes change (drag & drop) */
  onReorder?: (newData: TData[]) => void;
  /** Fonction appelée lorsque l'utilisateur clique sur une ligne */
  onRowClick?: (row: TData) => void;
  /** Identifiant unique utilisé pour le drag & drop (défaut: 'id') */
  dragIdKey?: keyof TData;
  /** Active la pagination manuelle (côté serveur). Nécessite les props `pageCount`, `pageIndex`… */
  manualPagination?: boolean;
}

export interface DragHandleProps {
  /** Attributs dnd‑kit (à passer depuis le parent sortable) */
  attributes?: any;
  /** Listeners dnd‑kit */
  listeners?: any;
  /** Classes additionnelles */
  className?: string;
}

export interface DataTableEmptyProps<TData> {
  /** Instance de la table TanStack */
  table: Table<TData>;
  /** Indique si des filtres sont actifs (détermine le message) */
  hasFilters?: boolean;
  /** Callback pour créer un nouvel élément */
  onCreateNew?: () => void;
  /** Afficher le bouton de création (si `onCreateNew` fourni) */
  canCreate?: boolean;
  /** Message personnalisé (remplace le message par défaut) */
  emptyMessage?: string;
  /** Description supplémentaire */
  emptyDescription?: string;
  /** Icône personnalisée (remplace l'icône par défaut) */
  emptyIcon?: LucideIcon;
  /**  Icône personnalisée (remplace l'icône par défaut) */
  EmptyActionIcon?: LucideIcon;
  /** URL d'une image personnalisée (remplace l'icône) */
  EmptyIllustration?: string;
  /** Titre personnalisé */
  emptyTitle?: string;
  /** Texte du bouton de création (défaut: "Créer") */
  createButtonText?: string;
  /** Texte du bouton de réinitialisation (défaut: "Effacer les filtres") */
  resetButtonText?: string;
  /** Callback personnalisé pour réinitialiser les filtres (mode distant). */
  onResetFilters?: () => void;
  /** Classes additionnelles */
  className?: string;
}
