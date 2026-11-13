// ─────────────────────────────────────────────────────────────────────────────
// Types spécifiques aux médecins
// ─────────────────────────────────────────────────────────────────────────────

import type { DoctorListItem as Doctor } from '@/types/Dto/doctor.dto';
import type { PatientListItem as Patient } from '@/types/Dto/patient.dto';
import type { DoctorRequest } from '@/types/models';
import type { ColumnDef } from '@tanstack/react-table';

/**
 * Configuration des actions disponibles pour chaque ligne médecin.
 * Toutes les lignes partagent les mêmes actions (pas de personnalisation par ligne).
 */
export interface DoctorRowActions {
  /** Voir le profil détaillé du médecin */
  onViewDetails?: (doctor: Doctor) => void;
  /** Contacter le médecin (téléphone, WhatsApp, email) */
  onContact?: (doctor: Doctor) => void;
  /** Prendre un rendez-vous (côté patient) */
  onBookAppointment?: (doctor: Doctor) => void;
  /** Éditer le médecin (ouvrir modal) – utilisé en variante simple */
  onEdit?: (doctor: Doctor) => void;
}

/**
 * Enrichissements pour la variante simple (données supplémentaires calculées ou issues d'API).
 * Toutes les fonctions sont optionnelles ; si absentes, la colonne affiche "—" ou une valeur par défaut.
 */
export interface DoctorEnrichments {
  /** Nombre de patients suivis par le médecin */
  getPatientCount?: (doctor: Doctor) => number;
  /** Note moyenne (0–5) issue des avis patients */
  getAverageRating?: (doctor: Doctor) => number;
  /** Résumé textuel des disponibilités (ex: "Lu-Ven 9h-17h") */
  getAvailabilitySummary?: (doctor: Doctor) => string;
  /** Indique si le médecin est disponible aujourd'hui (pour l'annuaire) */
  isAvailableToday?: (doctor: Doctor) => boolean;
}

/**
 * Options de configuration des colonnes médecin.
 */
export interface DoctorColumnsOptions {
  /** Variante d'affichage : 'simple' (annuaire/dashboard) ou 'editable' (CRUD) */
  variant?: 'simple' | 'editable';
  /** Callbacks pour les actions de ligne (toutes variantes) */
  actions?: DoctorRowActions;
  /**
   * Uniquement pour la variante 'editable' : callback générique de mise à jour.
   * Utilisé par toutes les colonnes éditables.
   */
  onUpdateDoctor?: (doctor: Doctor, updates: Partial<Doctor>) => Promise<void>;
  /** Enrichissements pour la variante simple (données supplémentaires) */
  enrichments?: DoctorEnrichments;
  /** Configuration fine : afficher/masquer certaines colonnes (optionnel) */
  columnConfig?: {
    showSpecialization?: boolean;
    showLicenseNumber?: boolean;
    showAddress?: boolean;
    showConsultationFee?: boolean;
    showTeleconsultation?: boolean;
    showPatientCount?: boolean;
    showRating?: boolean;
    showAvailability?: boolean;
    showStatus?: boolean;
    showLastActivity?: boolean;
  };
  /** Colonnes supplémentaires à ajouter à la fin */
  extraColumns?: ColumnDef<Doctor>[];
  /** Masquer certaines colonnes par leur accessorKey ou id */
  hiddenColumns?: Array<
    | keyof Doctor
    | 'specialization'
    | 'licenseNumber'
    | 'address'
    | 'consultationFee'
    | 'teleconsultationEnabled'
    | 'isActive'
    | 'patientCount'
    | 'upcomingAppointments'
    | 'averageRating'
    | 'availabilitySummary'
    | 'lastActivityAt'
  >;
}

// ─────────────────────────────────────────────────────────────────────────────
// Types spécifiques aux demandes de médecins
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Configuration des actions disponibles pour chaque ligne de demande.
 * Tous les callbacks sont optionnels.
 */
export interface DoctorRequestRowActions {
  /** Voir le détail complet de la demande */
  onViewDetails?: (request: DoctorRequest) => void;
  /** Approuver la demande (créer automatiquement le compte médecin) */
  onApprove?: (request: DoctorRequest) => Promise<void> | void;
  /** Rejeter la demande (avec éventuellement un commentaire) */
  onReject?: (request: DoctorRequest, comment?: string) => Promise<void> | void;
  /** Contacter le demandeur (téléphone, WhatsApp, email) */
  onContact?: (request: DoctorRequest) => void;
  /** Marquer la demande comme "en cours de vérification" (pour les gestionnaires) */
  onMarkPending?: (request: DoctorRequest) => Promise<void> | void;
  /** Télécharger les documents justificatifs (si `serviceDocumentUrl` existe) */
  onDownloadDocument?: (request: DoctorRequest) => void;
}

/**
 * Enrichissements pour la variante admin (données supplémentaires calculées).
 */
export interface DoctorRequestEnrichments {
  /** Nombre de jours écoulés depuis la demande (ou depuis le dernier traitement) */
  getDaysPending?: (request: DoctorRequest) => number;
}

/**
 * Options de configuration des colonnes des demandes médecin.
 */
export interface DoctorRequestColumnsOptions {
  /** Variante d’affichage : 'admin' (dashboard gestion) ou 'simple' (liste légère) */
  variant?: 'admin' | 'simple';
  /** Callbacks pour les actions de ligne */
  actions?: DoctorRequestRowActions;
  /** Enrichissements (données supplémentaires) */
  enrichments?: DoctorRequestEnrichments;
  /** Configuration fine : afficher/masquer certaines colonnes */
  columnConfig?: {
    showSpecialization?: boolean;
    showLicenseNumber?: boolean;
    showFee?: boolean;
    showTeleconsultation?: boolean;
    showLocation?: boolean;
    showDaysPending?: boolean;
    showDocuments?: boolean;
    showActions?: boolean;
  };
  /** Colonnes supplémentaires à ajouter à la fin */
  extraColumns?: ColumnDef<DoctorRequest>[];
  /** Masquer certaines colonnes par leur `accessorKey` ou `id` */
  hiddenColumns?: Array<
    | 'firstName'
    | 'lastName'
    | 'email'
    | 'phone'
    | 'specialization'
    | 'licenseNumber'
    | 'consultationFee'
    | 'teleconsultationEnabled'
    | 'city'
    | 'status'
    | 'requestedAt'
    | 'processedAt'
    | 'daysPending'
    | 'documents'
  >;
}

// ─────────────────────────────────────────────────────────────────────────────
// Types spécifiques aux patients
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Configuration des actions disponibles pour chaque ligne patient.
 * Ces callbacks sont utilisés par la colonne d'actions (`DataTableRowActions`).
 * Toutes les lignes partagent les mêmes actions (pas de personnalisation par ligne).
 */
export interface PatientRowActions {
  /** Voir le détail du patient (profil complet) */
  onViewDetails?: (patient: Patient) => void;
  /** Contacter le patient (téléphone, WhatsApp, etc.) */
  onContact?: (patient: Patient) => void;
  /** Voir l'historique des prescriptions */
  onViewPrescriptions?: (patient: Patient) => void;
}

/**
 * Enrichissements pour la variante simple (données supplémentaires calculées ou issues d'API).
 * Toutes les fonctions sont optionnelles ; si absentes, la colonne affiche "—" ou une valeur par défaut.
 */
export interface PatientEnrichments {
  /** Nombre de prescriptions actives (ou total) */
  getPrescriptionCount?: (patient: Patient) => number;
  /** Date de la prochaine prise (pour l'affichage dans la colonne prescriptions) */
  getNextDoseAt?: (patient: Patient) => Date | string | null | undefined;
  /** Taux d'observance (0–100) */
  getAdherenceRate?: (patient: Patient) => number | undefined;
  /** Nombre de rendez-vous à venir */
  getAppointmentCount?: (patient: Patient) => number;
  /** Nombre d'alertes actives (critiques / hautes) */
  getAlertsCount?: (patient: Patient) => number;
}

/**
 * Options de configuration des colonnes patient.
 */
export interface PatientColumnsOptions {
  /** Variante d'affichage : 'simple' (dashboard) ou 'editable' (CRUD) */
  variant?: 'simple' | 'editable';
  /** Callbacks pour les actions de ligne (toutes variantes) */
  actions?: PatientRowActions;
  /**
   * Uniquement pour la variante 'editable' : callback générique de mise à jour.
   * Il est utilisé par toutes les colonnes éditables.
   */
  onUpdatePatient?: (patient: Patient, updates: Partial<Patient>) => Promise<void>;
  /** Enrichissements pour la variante simple (données supplémentaires) */
  enrichments?: PatientEnrichments;
  /** Configuration fine : afficher/masquer certaines colonnes (optionnel) */
  columnConfig?: {
    showBloodType?: boolean;
    showHeight?: boolean;
    showWeight?: boolean;
    showAllergies?: boolean;
    showChronicDiseases?: boolean;
    showActivePrescriptions?: boolean;
    showAdherence?: boolean;
    showAppointments?: boolean;
    showAlerts?: boolean;
    showStatus?: boolean;
  };
  /** Colonnes supplémentaires à ajouter à la fin */
  extraColumns?: ColumnDef<Patient>[];
  /** Masquer certaines colonnes par leur accessorKey ou id */
  hiddenColumns?: Array<
    | keyof Patient
    | 'dateOfBirth'
    | 'height'
    | 'weight'
    | 'bloodType'
    | 'allergies'
    | 'chronicDiseases'
    | 'prescriptionCount'
    | 'adherenceRate'
    | 'appointmentCount'
    | 'alertsCount'
    | 'isActive'
  >;
}
