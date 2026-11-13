/**
 * @module tables/contacts/types
 * @description
 * Types et configurations partagés pour les tableaux des modules Contact et Newsletter.
 *
 * ## Modules couverts
 * - **Messages de contact** (admin) : liste, détails, actions
 * - **Abonnés newsletter** (admin) : liste, actions
 *
 * @author Stive Junior
 * @version 1.0.0
 *
 * @see {@link ContactMessageDTO}
 * @see {@link NewsletterSubscriptionDTO}
 */

import type { NewsletterSubscriptionDTO } from '@/types/Dto/contact.dto';
// ============================================================================
// TYPES DE COLONNES – CONFIGURATION
// ============================================================================

/**
 * Configuration des colonnes visibles pour le tableau des messages de contact.
 * @interface ContactColumnConfig
 */
export interface ContactColumnConfig {
  /** Afficher la colonne nom (défaut : true) */
  showName?: boolean;
  /** Afficher la colonne email (défaut : true) */
  showEmail?: boolean;
  /** Afficher la colonne sujet (défaut : true) */
  showSubject?: boolean;
  /** Afficher la colonne message (défaut : true) */
  showMessage?: boolean;
  /** Afficher la colonne téléphone (défaut : false) */
  showPhone?: boolean;
  /** Afficher la colonne statut (défaut : true) */
  showStatus?: boolean;
  /** Afficher la colonne date de création (défaut : true) */
  showCreatedAt?: boolean;
  /** Afficher les actions (défaut : true) */
  showActions?: boolean;
}

/**
 * Configuration des colonnes visibles pour le tableau des abonnés newsletter.
 * @interface NewsletterColumnConfig
 */
export interface NewsletterColumnConfig {
  /** Afficher la colonne email (défaut : true) */
  showEmail?: boolean;
  /** Afficher la colonne statut actif (défaut : true) */
  showStatus?: boolean;
  /** Afficher la colonne date d'inscription (défaut : true) */
  showSubscribedAt?: boolean;
  /** Afficher la colonne source (défaut : true) */
  showSource?: boolean;
  /** Afficher les actions (défaut : true) */
  showActions?: boolean;
}

/**
 * Callbacks d'actions disponibles sur les lignes du tableau des abonnés newsletter.
 * @interface NewsletterTableActions
 */
export interface NewsletterTableActions {
  /** Voir le détail de l'abonné */
  onView?: (subscriber: NewsletterSubscriptionDTO) => void;
  /** Désinscrire (passer isActive à false) – action logique */
  onUnsubscribe?: (subscriber: NewsletterSubscriptionDTO) => void;
  /** Réactiver (passer isActive à true) */
  onReactivate?: (subscriber: NewsletterSubscriptionDTO) => void;
  /** Supprimer définitivement l'abonné (admin uniquement) */
  onDelete?: (subscriber: NewsletterSubscriptionDTO) => void;
}

// ============================================================================
// OPTIONS DE GÉNÉRATION DES COLONNES
// ============================================================================

/**
 * Options complètes pour la génération des colonnes du tableau des abonnés newsletter.
 * @interface NewsletterColumnsOptions
 */
export interface NewsletterColumnsOptions {
  /** Configuration des colonnes visibles */
  columnConfig?: NewsletterColumnConfig;
  /** Callbacks d'actions */
  actions?: NewsletterTableActions;
}

// ============================================================================
// CONFIGURATIONS VISUELLES (STATUTS)
// ============================================================================

/**
 * Configuration des badges de statut pour les abonnés newsletter.
 */
export const NEWSLETTER_STATUS_CONFIG = {
  active: {
    label: 'Actif',
    colorClass:
      'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-0',
  },
  inactive: {
    label: 'Désabonné',
    colorClass: 'bg-gray-50 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-0',
  },
} as const;
