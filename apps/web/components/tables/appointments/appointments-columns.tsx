/**
 * @module tables/appointments/appointments-columns
 * @description
 * Définitions de colonnes complètes et réutilisables pour le tableau des rendez-vous VitaCare.
 *
 * Ce fichier remplace `dashboard-appointments-columns.tsx` et centralise TOUTES les colonnes
 * possibles pour un rendez-vous. Il s'adapte automatiquement au rôle (doctor / patient / admin)
 * via la prop `variant`.
 *
 * Colonnes disponibles :
 * - `patient`        : Avatar + nom + téléphone (+ badge maladies chroniques)
 * - `doctor`         : Avatar + nom + spécialité
 * - `title`          : Motif / titre du rendez-vous avec icône de type
 * - `dateTime`       : Date + heure de début + heure de fin + durée
 * - `type`           : Type de consultation (badge coloré)
 * - `status`         : Statut du cycle de vie (badge éditable)
 * - `location`       : Lieu ou lien visio
 * - `duration`       : Durée en minutes
 * - `notes`          : Notes médicales (tronquées)
 * - `reference`      : Numéro de référence
 * - `fee`            : Tarif de consultation
 * - `payment`        : Statut du paiement
 * - `urgent`         : Indicateur d'urgence
 * - `actions`        : Actions rapides contextuelles selon le statut
 *
 * @author Stive Junior
 * @version 1.0.0
 *
 * @example
 * ```tsx
 * import { getAppointmentColumns } from '@/components/tables/appointments/appointments-columns'
 *
 * // Vue médecin — colonnes patient, date, type, statut, actions
 * const columns = getAppointmentColumns({
 *   variant: 'doctor',
 *   columnConfig: { showDoctor: false, showLocation: true, showDuration: true },
 *   actions: {
 *     onView: (apt) => navigate(`/appointments/${apt.id}`),
 *     onCancel: async (apt) => await cancelAppointment(apt.id),
 *   },
 * })
 *
 * // Vue patient — colonnes médecin, date, statut
 * const columns = getAppointmentColumns({
 *   variant: 'patient',
 *   columnConfig: { showPatient: false },
 * })
 * ```
 */

import type { ColumnDef } from '@tanstack/react-table';
import { format, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  Clock,
  MapPin,
  Stethoscope,
  AlertTriangle,
  FileText,
  Check,
  X,
  RefreshCw,
  Eye,
  DollarSign,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { createAvatarWithTextColumn } from '@/components/tables/factory';
import { AppointmentStatus, getStatusLabel } from '@/types/enums';
import type { AppointmentDTO } from '@/types/Dto/appointment.dto';
import { cn } from '@/lib/utils';
import { PAYMENT_STATUS_CONFIG, STATUS_BADGE_COLOR, type AppointmentColumnsOptions } from './types';
import { DataTableRowActions } from '../data-table-row-actions';
import type { CustomRowAction, RowActionsConfig } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Définitions de colonnes individuelles
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonne "Patient" : avatar + nom complet + téléphone + badge chronique éventuel.
 * Utilisée par la vue médecin et la vue admin.
 */
function colPatient(): ColumnDef<AppointmentDTO> {
  return createAvatarWithTextColumn<AppointmentDTO>({
    accessorKey: 'patient.fullName',
    title: 'Patient',
    getAvatarUrl: (row) => row.patient.avatarUrl,
    getInitials: (row) =>
      `${row.patient.firstName[0] ?? ''}${row.patient.lastName[0] ?? ''}`.toUpperCase(),
    getPrimaryText: (row) => `${row.patient.firstName} ${row.patient.lastName}`,
    getSecondaryText: (row) => row.patient.phone,
    getBadge: (row) =>
      row.patient.chronicDiseases?.length
        ? {
            label: 'Chronique',
            colorClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
          }
        : undefined,
    avatarSize: 'md',
    size: 220,
    enableSorting: true,
  });
}

/**
 * Colonne "Médecin" : avatar + "Dr. Nom" + spécialité.
 * Utilisée par la vue patient et la vue admin.
 */
function colDoctor(): ColumnDef<AppointmentDTO> {
  return createAvatarWithTextColumn<AppointmentDTO>({
    accessorKey: 'doctor.fullName',
    title: 'Médecin',
    getAvatarUrl: (row) => row.doctor.avatarUrl,
    getInitials: (row) =>
      `${row.doctor.firstName[0] ?? ''}${row.doctor.lastName[0] ?? ''}`.toUpperCase(),
    getPrimaryText: (row) => `${row.doctor.firstName} ${row.doctor.lastName}`,
    getSecondaryText: (row) => row.doctor.specialization,
    avatarSize: 'md',
    size: 220,
    enableSorting: true,
  });
}

/**
 * Colonne "Motif" : titre du rendez-vous + icône de type.
 */
function colTitle(): ColumnDef<AppointmentDTO> {
  return {
    accessorKey: 'reason',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Motif" />,
    cell: ({ row }) => {
      const apt = row.original;

      const reason = apt.reason.length > 40 ? `${apt.reason.slice(0, 40)}…` : apt.reason;

      return (
        <div className="flex min-w-0 items-start gap-2">
          <Stethoscope className={cn('mt-0.5 size-3.5 shrink-0 bg-emerald-50 text-emerald-700')} />
          <div className="min-w-20">
            <p className="truncate text-sm font-medium leading-tight">{reason}</p>
          </div>
        </div>
      );
    },
    enableSorting: true,
    size: 180,
  };
}

/**
 * Colonne "Date & Heure" : date en ligne 1, horaire en ligne 2, durée en ligne 3.
 */
function colDateTime(): ColumnDef<AppointmentDTO> {
  return {
    accessorKey: 'dateTime',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Date & Heure" icon={Clock} />
    ),
    cell: ({ row }) => {
      const apt = row.original;
      const start = new Date(apt.dateTime);
      const now = new Date();
      const todayFlag = isToday(start);
      const isPast = start < now && !todayFlag; // passé ≠ aujourd'hui

      return (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'text-sm font-medium capitalize',
                todayFlag && 'text-primary font-semibold',
                isPast && 'text-foreground/70', // atténué mais lisible
              )}
            >
              {todayFlag ? "Aujourd'hui" : format(start, 'EEE d MMM yyyy', { locale: fr })}
            </span>
          </div>
          <div className="text-muted-foreground flex items-center gap-1 text-xs">
            <Clock className="size-3 shrink-0" />
            <span>{format(start, 'HH:mm', { locale: fr })}</span>
          </div>
        </div>
      );
    },
    enableSorting: true,
    size: 180,
  };
}

function colRequestDate(): ColumnDef<AppointmentDTO> {
  return {
    accessorKey: 'createdAt',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Demandé le" icon={Clock} />
    ),
    cell: ({ row }) => {
      const createdAt = row.original.createdAt;
      if (!createdAt) return <span className="text-muted-foreground text-xs">—</span>;
      const date = new Date(createdAt);
      const todayFlag = isToday(date);
      return (
        <div className="flex flex-col">
          <span className={cn('text-sm', todayFlag && 'font-semibold')}>
            {todayFlag ? "Aujourd'hui" : format(date, 'd MMM yyyy', { locale: fr })}
          </span>
          <span className="text-muted-foreground flex items-center gap-1 text-xs">
            <Clock className="size-3 shrink-0" />
            {format(date, 'HH:mm', { locale: fr })}
          </span>
        </div>
      );
    },
    enableSorting: true,
    size: 150,
  };
}
/**
 * Colonne "Statut" : badge couleur selon le cycle de vie.
 */
function colStatus(): ColumnDef<AppointmentDTO> {
  return {
    accessorKey: 'status',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Statut" />,
    cell: ({ row }) => {
      const status = row.original.status as AppointmentStatus;
      return (
        <Badge variant="outline" className={cn('border-0 text-xs', STATUS_BADGE_COLOR[status])}>
          {getStatusLabel(status)}
        </Badge>
      );
    },
    enableSorting: true,
    size: 120,
    filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
  };
}

/**
 * Colonne "Lieu" : adresse ou lien visio avec icône adaptative.
 */
function colLocation(): ColumnDef<AppointmentDTO> {
  return {
    accessorKey: 'location',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Lieu" icon={MapPin} />,
    cell: ({ row }) => {
      const location = row.original.location;
      if (!location) return <span className="text-muted-foreground text-xs">—</span>;

      return (
        <div className="text-muted-foreground flex max-w-[160px] items-center gap-1.5 text-xs">
          <MapPin className="size-3 shrink-0" />
          <span className="truncate">{location}</span>
        </div>
      );
    },
    enableSorting: false,
    size: 160,
  };
}

/**
 * Colonne "Notes" : notes médicales tronquées avec tooltip.
 */
function colNotes(): ColumnDef<AppointmentDTO> {
  return {
    accessorKey: 'notes',
    header: 'Notes',
    cell: ({ row }) => {
      const notes = row.original.notes;
      if (!notes) return <span className="text-muted-foreground text-xs">—</span>;

      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <p className="text-muted-foreground line-clamp-2 max-w-[180px] cursor-default text-xs">
                {notes}
              </p>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs">{notes}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    },
    enableSorting: false,
    size: 180,
  };
}

/**
 * Colonne "Tarif" : tarif de consultation.
 */
function colFee(): ColumnDef<AppointmentDTO> {
  return {
    accessorKey: 'consultationFee',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Tarif" icon={DollarSign} />
    ),
    cell: ({ row }) => {
      const fee = row.original.consultationFee;
      if (!fee) return <span className="text-muted-foreground text-xs">—</span>;
      return <span className="text-sm tabular-nums">{fee.toLocaleString('fr-FR')} FCFA</span>;
    },
    enableSorting: true,
    size: 120,
  };
}

/**
 * Colonne "Paiement" : statut du paiement.
 */
function colPayment(): ColumnDef<AppointmentDTO> {
  return {
    accessorKey: 'paymentStatus',
    header: 'Paiement',
    cell: ({ row }) => {
      const ps = row.original.paymentStatus;
      if (!ps) return <span className="text-muted-foreground text-xs">—</span>;
      const cfg = PAYMENT_STATUS_CONFIG[ps];
      return (
        <Badge variant="outline" className={cn('border-0 text-xs', cfg ? cfg.cls : '')}>
          {cfg ? cfg.label : ps}
        </Badge>
      );
    },
    enableSorting: false,
    size: 100,
  };
}

/**
 * Colonne "Actions" : bouton principal unique + dropdown pour les autres actions.
 */
/**
 * Colonne "Actions" – refondue avec DataTableRowActions.
 */
function colActions(
  actions: AppointmentColumnsOptions['actions'],
  variant: 'doctor' | 'patient' | 'admin',
): ColumnDef<AppointmentDTO> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const apt = row.original;
      const status = apt.status as AppointmentStatus;

      // ── Permissions (identiques à l'original) ──
      const canConfirm = status === AppointmentStatus.PENDING && variant !== 'patient';
      const finalStatuses: readonly AppointmentStatus[] = [
        AppointmentStatus.CANCELLED,
        AppointmentStatus.COMPLETED,
        AppointmentStatus.NO_SHOW,
      ];
      const canCancel = !finalStatuses.includes(status);
      const canReschedule = canCancel && status !== AppointmentStatus.IN_PROGRESS;
      const canComplete = status === AppointmentStatus.IN_PROGRESS && variant !== 'patient';
      const editableStatuses: readonly AppointmentStatus[] = [
        AppointmentStatus.CONFIRMED,
        AppointmentStatus.PENDING,
      ];
      const canNoShow = editableStatuses.includes(status) && variant !== 'patient';

      // ── Définition de toutes les actions possibles ──
      const customActions: CustomRowAction<AppointmentDTO>[] = [];

      // Confirmer (action prioritaire)
      if (canConfirm && actions?.onConfirm) {
        customActions.push({
          label: 'Confirmer',
          icon: <Check className="mr-2 h-4 w-4" />,
          className: 'text-emerald-600 focus:text-emerald-600',
          onClick: (apt) => actions.onConfirm!(apt),
        });
      }

      // Terminer (prioritaire si en cours)
      if (canComplete && actions?.onComplete) {
        customActions.push({
          label: 'Terminer',
          icon: <Check className="mr-2 h-4 w-4" />,
          className: 'text-emerald-600 focus:text-emerald-600',
          onClick: (apt) => actions.onComplete!(apt),
        });
      }

      // Reprogrammer
      if (canReschedule && actions?.onReschedule) {
        customActions.push({
          label: 'Reprogrammer',
          icon: <RefreshCw className="mr-2 h-4 w-4" />,
          className: 'text-blue-600 focus:text-blue-600',
          onClick: (apt) => actions.onReschedule!(apt),
        });
      }

      // Annuler
      if (canCancel && actions?.onCancel) {
        customActions.push({
          label: 'Annuler',
          icon: <X className="mr-2 h-4 w-4" />,
          className: 'text-destructive focus:text-destructive',
          onClick: (apt) => actions.onCancel!(apt),
        });
      }

      // Voir les détails
      if (actions?.onView) {
        customActions.push({
          label: 'Voir les détails',
          icon: <Eye className="mr-2 h-4 w-4" />,
          onClick: (apt) => actions.onView!(apt),
        });
      }

      // Modifier les notes
      if (actions?.onEditNotes) {
        customActions.push({
          label: 'Modifier les notes',
          icon: <FileText className="mr-2 h-4 w-4" />,
          onClick: (apt) => actions.onEditNotes!(apt),
        });
      }

      // Marquer comme "non présenté"
      if (canNoShow && actions?.onMarkNoShow) {
        customActions.push({
          label: 'Non présenté',
          icon: <AlertTriangle className="mr-2 h-4 w-4" />,
          className: 'text-amber-600 focus:text-amber-600',
          onClick: (apt) => actions.onMarkNoShow!(apt),
        });
      }

      // ── Configuration pour DataTableRowActions ──
      const rowActionsConfig: RowActionsConfig<AppointmentDTO> = {
        customActions,
      };

      return <DataTableRowActions row={apt} actions={rowActionsConfig} />;
    },
    enableSorting: false,
    enableHiding: false,
    size: 80,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Fonction principale d'assemblage
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Génère le tableau complet de colonnes pour les rendez-vous.
 *
 * L'ordre des colonnes suit les bonnes pratiques UX :
 * 1. Identité (patient / médecin selon la variante)
 * 2. Motif (titre)
 * 3. Date & Heure
 * 4. Type
 * 5. Statut
 * 6. Informations secondaires (lieu, durée, tarif, paiement)
 * 7. Actions
 *
 * @param options - {@link AppointmentColumnsOptions}
 * @returns Tableau de `ColumnDef<AppointmentDTO>`
 */
export function getAppointmentColumns(
  options: AppointmentColumnsOptions = {},
): ColumnDef<AppointmentDTO>[] {
  const { variant = 'doctor', columnConfig = {}, actions } = options;

  // Valeurs par défaut selon la variante
  const defaults = {
    showPatient: variant !== 'patient',
    showDoctor: variant !== 'doctor',
    showTitle: true,
    showDateTime: true,
    showType: true,
    showStatus: true,
    showLocation: true,
    showNotes: true,
    showReference: false,
    showFee: true,
    showPayment: true,
    showUrgent: true,
    showActions: true,
    showRequestDate: false,
  };

  // Fusion avec la configuration explicite
  const cfg = { ...defaults, ...columnConfig };

  const columns: ColumnDef<AppointmentDTO>[] = [];

  // ── 1. Identité ──────────────────────────────────────────
  if (cfg.showPatient) columns.push(colPatient());
  if (cfg.showDoctor) columns.push(colDoctor());

  if (cfg.showRequestDate) columns.push(colRequestDate());

  // ── 2. Motif ─────────────────────────────────────────────
  if (cfg.showTitle) columns.push(colTitle());

  // ── 3. Date & Heure ───────────────────────────────────────
  if (cfg.showDateTime) columns.push(colDateTime());

  // ── 5. Statut ─────────────────────────────────────────────
  if (cfg.showStatus) columns.push(colStatus());

  // ── 6. Informations secondaires ───────────────────────────
  if (cfg.showLocation) columns.push(colLocation());
  if (cfg.showNotes) columns.push(colNotes());
  if (cfg.showFee) columns.push(colFee());
  if (cfg.showPayment) columns.push(colPayment());

  // ── 7. Actions ────────────────────────────────────────────
  if (cfg.showActions && actions) {
    columns.push(colActions(actions, variant));
  }

  return columns;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pré-sets de colonnes (pour usage rapide)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonnes allégées pour le widget dashboard médecin.
 * Patient + Date + Type + Statut + Actions (sans le titre).
 */
export function getDoctorColumns(
  actions?: AppointmentColumnsOptions['actions'],
): ColumnDef<AppointmentDTO>[] {
  return getAppointmentColumns({
    variant: 'doctor',
    columnConfig: {
      showReason: false,
      showLocation: false,
      showNotes: false,
    },
    actions,
  });
}

/**
 * Colonnes allégées pour le widget dashboard patient.
 * Médecin + Date + Type + Statut + Actions (sans le titre).
 */
export function getPatientColumns(
  actions?: AppointmentColumnsOptions['actions'],
): ColumnDef<AppointmentDTO>[] {
  return getAppointmentColumns({
    variant: 'patient',
    columnConfig: {
      showReason: false,
      showLocation: false,
      showNotes: false,
    },
    actions,
  });
}

/**
 * Colonnes complètes pour la page de liste admin.
 * Patient + Médecin + Titre + Date + Type + Statut + Lieu + Tarif + Actions.
 */
export function getAdminAppointmentColumns(
  actions?: AppointmentColumnsOptions['actions'],
): ColumnDef<AppointmentDTO>[] {
  return getAppointmentColumns({
    variant: 'admin',
    columnConfig: {
      showPatient: true,
      showDoctor: true,
      showReason: true,
      showLocation: true,
      showFee: true,
      showPayment: true,
    },
    actions,
  });
}
