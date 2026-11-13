import type { PaymentStatus } from '@/lib/validators';
import { AppointmentStatus } from '@/types';
import type { AppointmentDTO } from '@/types/Dto/appointment.dto';

/**
 * @interface AppointmentColumnConfig
 * @description Configuration des colonnes visibles dans le tableau de rendez-vous.
 * Permet de personnaliser l'affichage selon le rôle (patient, médecin, admin).
 */
export interface AppointmentColumnConfig {
  /** Afficher la colonne patient (défaut : true) */
  showPatient?: boolean;
  /** Afficher la colonne médecin (défaut : true) */
  showDoctor?: boolean;
  /** Afficher la colonne date/heure (défaut : true) */
  showDateTime?: boolean;
  /** Afficher la colonne statut (défaut : true) */
  showStatus?: boolean;
  /** Afficher la colonne lieu (défaut : false) */
  showLocation?: boolean;
  /** Afficher la colonne motif (défaut : true) */
  showReason?: boolean;
  /** Afficher la colonne notes (défaut : false) */
  showNotes?: boolean;
  /** Afficher la colonne tarif (défaut : false) */
  showFee?: boolean;
  /** Afficher la colonne paiement (défaut : false) */
  showPayment?: boolean;
  /** Afficher les actions (défaut : true) */
  showActions?: boolean;
  /** */
  showRequestDate?: boolean;
}

/**
 * @interface AppointmentTableActions
 * @description Callbacks d'actions disponibles sur les lignes du tableau.
 */
export interface AppointmentTableActions {
  /** Voir le détail du rendez-vous */
  onView?: (appointment: AppointmentDTO) => void;
  /** Confirmer le rendez-vous */
  onConfirm?: (appointment: AppointmentDTO) => Promise<void>;
  /** Annuler le rendez-vous */
  onCancel?: (appointment: AppointmentDTO) => Promise<void>;
  /** Reprogrammer le rendez-vous */
  onReschedule?: (appointment: AppointmentDTO) => void;
  /** Marquer comme terminé */
  onComplete?: (appointment: AppointmentDTO) => Promise<void>;
  /** Marquer comme non-présenté */
  onMarkNoShow?: (appointment: AppointmentDTO) => Promise<void>;
  /** Modifier les notes */
  onEditNotes?: (appointment: AppointmentDTO) => void;
}

/**
 * @interface AppointmentColumnsOptions
 * @description Options complètes pour la génération des colonnes.
 */
export interface AppointmentColumnsOptions {
  /** Configuration des colonnes visibles */
  columnConfig?: AppointmentColumnConfig;
  /** Callbacks d'actions */
  actions?: AppointmentTableActions;
  /**
   * Variante de vue selon le rôle.
   * - `doctor`  : colonnes centrées sur le patient
   * - `patient` : colonnes centrées sur le médecin
   */
  variant?: 'doctor' | 'patient' | 'admin';
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers d'affichage
// ─────────────────────────────────────────────────────────────────────────────

/** Couleur CSS du badge de statut */
export const STATUS_BADGE_COLOR: Record<AppointmentStatus, string> = {
  [AppointmentStatus.PENDING]:
    'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
  [AppointmentStatus.CONFIRMED]:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
  [AppointmentStatus.IN_PROGRESS]:
    'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400',
  [AppointmentStatus.COMPLETED]: 'bg-muted text-muted-foreground',
  [AppointmentStatus.CANCELLED]: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400',
  [AppointmentStatus.NO_SHOW]: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400',
  [AppointmentStatus.RESCHEDULED]:
    'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400',
};

/** Couleur du badge de paiement */
export const PAYMENT_STATUS_CONFIG: Record<PaymentStatus, { label: string; cls: string }> = {
  pending: { label: 'En attente', cls: 'bg-amber-50 text-amber-700' },
  paid: { label: 'Payé', cls: 'bg-emerald-50 text-emerald-700' },
  failed: { label: 'Échoué', cls: 'bg-red-50 text-red-700' },
  cancel: { label: 'Annulé', cls: 'bg-red-50 text-red-700' },
} as const;
