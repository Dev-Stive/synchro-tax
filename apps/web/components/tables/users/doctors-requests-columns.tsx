// src/components/tables/users/doctors-requests-columns.tsx

/**
 * @module tables/users/doctors-requests-columns
 * @description
 * Colonnes pour le tableau des demandes d’inscription des médecins (DoctorRequest).
 * Deux variantes principales :
 * - `admin`   : pour le dashboard administrateur – affiche toutes les informations utiles
 *               (statut, spécialité, licence, honoraires, téléconsultation, documents,
 *               actions d’approbation/rejet).
 * - `simple`  : pour une vue légère (par exemple, dans un profil ou une liste de suivi).
 *
 * Chaque colonne intègre des badges de statut colorés, des icônes contextuelles,
 * et des actions de ligne (approuver, rejeter, voir détails, contacter).
 *
 * @author Stive Junior
 * @version 2.0.0
 *
 * @see {@link DoctorRequest} – Interface source
 * @see {@link DataTableColumnHeader} – En-tête de colonne avec tri
 * @see {@link DataTableRowActions} – Gestion des actions de ligne
 *
 * @example
 * ```tsx
 * // Variante admin pour le dashboard de gestion
 * const columns = getDoctorRequestColumns({
 *   variant: 'admin',
 *   actions: {
 *     onApprove: async (request) => approveRequest(request.id),
 *     onReject: async (request) => rejectRequest(request.id, comment),
 *     onViewDetails: (request) => navigate(`/admin/requests/${request.id}`),
 *     onContact: (request) => openWhatsApp(request.phone),
 *   },
 *   enrichments: { getDaysPending: (req) => daysSince(req.requestedAt) },
 * });
 * ```
 */

import type { ColumnDef } from '@tanstack/react-table';
import { formatDistanceToNow, format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  Stethoscope,
  Award,
  DollarSign,
  Video,
  MapPin,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
  MessageSquare,
  CheckSquare,
  XSquare,
  FileText,
  Calendar,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { DataTableRowActions } from '@/components/tables/data-table-row-actions';
import { cn } from '@/lib/utils';
import type { DoctorRequest } from '@/types/models';
import type { RowActionsConfig, CustomRowAction } from '@/components/tables/types';
import type { DoctorRequestStatus } from '@/types/enums';
import { createAvatarWithTextColumn } from '../factory';
import type {
  DoctorRequestRowActions,
  DoctorRequestColumnsOptions,
  DoctorRequestEnrichments,
} from './types';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers d'affichage
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Traduit le statut en français et retourne la variante de badge.
 */
function getStatusBadge(status: DoctorRequestStatus): {
  label: string;
  variant: 'default' | 'secondary' | 'destructive' | 'outline';
  icon: React.ElementType;
} {
  switch (status) {
    case 'PENDING':
      return {
        label: 'En attente',
        variant: 'secondary',
        icon: Clock,
      };
    case 'APPROVED':
      return {
        label: 'Approuvée',
        variant: 'default',
        icon: CheckCircle2,
      };
    case 'REJECTED':
      return {
        label: 'Rejetée',
        variant: 'destructive',
        icon: XCircle,
      };
    default:
      return {
        label: 'Inconnu',
        variant: 'outline',
        icon: AlertCircle,
      };
  }
}

/**
 * Formate une date relative (ex: "il y a 3 jours").
 */
function formatRelativeDate(dateStr?: string): string {
  if (!dateStr) return '—';
  return formatDistanceToNow(new Date(dateStr), { addSuffix: true, locale: fr });
}

/**
 * Formate une date absolue courte (ex: "12 mai 2025").
 */
function formatAbsoluteDate(dateStr?: string): string {
  if (!dateStr) return '—';
  return format(new Date(dateStr), 'dd MMM yyyy', { locale: fr });
}

/**
 * Formate le tarif de consultation.
 */
function formatFee(fee?: number): string {
  if (!fee) return '—';
  return new Intl.NumberFormat('fr-FR').format(fee) + ' FCFA';
}

/**
 * Retourne la couleur de fond pour le badge de statut (utile pour fond personnalisé, mais on utilise surtout variant).
 */
function statusIconColor(status: DoctorRequestStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'text-emerald-600';
    case 'REJECTED':
      return 'text-red-600';
    default:
      return 'text-amber-600';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Colonnes génériques (utilisées dans les deux variantes)
// ─────────────────────────────────────────────────────────────────────────────

function colRequesterInfo(): ColumnDef<DoctorRequest> {
  return createAvatarWithTextColumn<DoctorRequest>({
    accessorKey: 'firstName',
    title: 'Demandeur',
    getAvatarUrl: (doctor) => doctor.avatarUrl,
    getInitials: (doctor) => `${doctor.firstName[0]}${doctor.lastName[0]}`.toUpperCase(),
    getPrimaryText: (doctor) => `Dr. ${doctor.firstName} ${doctor.lastName}`,
    getSecondaryText: (doctor) => `${doctor.specialization}`,

    avatarSize: 'md',
    enableSorting: true,

    size: 140,
  });
}

/**
 * Configuration visuelle pour les statuts de rapport.
 */
export const STATUS_CONFIG: Record<
  DoctorRequestStatus,
  {
    label: string;
    bgColor: string;
    textColor: string;
    dotColor: string;
  }
> = {
  APPROVED: {
    label: getStatusBadge('APPROVED').label,
    bgColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
    textColor: 'text-emerald-700 dark:text-emerald-300',
    dotColor: 'bg-emerald-500',
  },
  PENDING: {
    label: getStatusBadge('PENDING').label,
    bgColor: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
    textColor: 'text-amber-700 dark:text-amber-300',
    dotColor: 'bg-amber-500',
  },
  REJECTED: {
    label: getStatusBadge('REJECTED').label,
    bgColor: 'bg-red-100 text-amber-700 dark:bg-red-950/40 dark:text-red-300',
    textColor: 'text-white-700 dark:text-white-300',
    dotColor: 'bg-red-500',
  },
};

/**
 * Colonne Statut
 */
function colStatus(): ColumnDef<DoctorRequest> {
  return {
    accessorKey: 'status',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Statut" />,
    cell: ({ row }) => {
      const status = row.original.status;
      const { icon: Icon } = getStatusBadge(status);
      const cfg = STATUS_CONFIG[status];
      if (!cfg) return null;
      return (
        <div className="flex items-center gap-1.5">
          <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', cfg.dotColor)} />
          <Badge
            variant="outline"
            className={cn('h-5 border-0 px-2 text-[11px] font-medium', cfg.bgColor, cfg.textColor)}
          >
            <Icon className={cn('h-3 w-3', statusIconColor(status))} />
            {cfg.label}
          </Badge>
        </div>
      );
    },
    enableSorting: true,
    size: 100,
  };
}

/**
 * Colonne "Date de demande" (date relative + absolue).
 */
function colRequestedDate(): ColumnDef<DoctorRequest> {
  return {
    accessorKey: 'requestedAt',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Demandé le" icon={Calendar} />
    ),
    cell: ({ row }) => {
      const date = row.original.requestedAt;
      if (!date) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm">{formatRelativeDate(date)}</span>
          <span className="text-muted-foreground text-xs">{formatAbsoluteDate(date)}</span>
        </div>
      );
    },
    enableSorting: true,
    size: 150,
  };
}

/**
 * Colonne "Date de traitement" (apparaît seulement si traité).
 */
function colProcessedDate(): ColumnDef<DoctorRequest> {
  return {
    accessorKey: 'processedAt',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Traité le" icon={Calendar} />
    ),
    cell: ({ row }) => {
      const date = row.original.processedAt;
      if (!date) return <span className="text-muted-foreground italic">Non traité</span>;
      return (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm">{formatRelativeDate(date)}</span>
          <span className="text-muted-foreground text-xs">{formatAbsoluteDate(date)}</span>
        </div>
      );
    },
    enableSorting: true,
    size: 150,
  };
}

/**
 * Colonne "Spécialité".
 */
function colSpecialization(): ColumnDef<DoctorRequest> {
  return {
    accessorKey: 'specialization',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Spécialité" icon={Stethoscope} />
    ),
    cell: ({ row }) => {
      const spec = row.original.specialization;
      if (!spec) return <span className="text-muted-foreground">—</span>;
      return (
        <Badge variant="outline" className="text-xs">
          {spec}
        </Badge>
      );
    },
    enableSorting: true,
    size: 150,
  };
}

/**
 * Colonne "N° licence".
 */
function colLicenseNumber(): ColumnDef<DoctorRequest> {
  return {
    accessorKey: 'licenseNumber',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="N° licence" icon={Award} />
    ),
    cell: ({ row }) => {
      const license = row.original.licenseNumber;
      if (!license) return <span className="text-muted-foreground">—</span>;
      return <span className="font-mono text-xs">{license}</span>;
    },
    enableSorting: true,
    size: 140,
  };
}

/**
 * Colonne "Honoraires" (FCFA).
 */
function colConsultationFee(): ColumnDef<DoctorRequest> {
  return {
    accessorKey: 'consultationFee',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Honoraires" icon={DollarSign} />
    ),
    cell: ({ row }) => {
      const fee = row.original.consultationFee;
      return <span className="font-medium tabular-nums">{formatFee(fee)}</span>;
    },
    enableSorting: true,
    size: 110,
  };
}

/**
 * Colonne "Téléconsultation" (oui/non).
 */
function colTeleconsultation(): ColumnDef<DoctorRequest> {
  return {
    accessorKey: 'teleconsultationEnabled',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Téléconsultation" icon={Video} />
    ),
    cell: ({ row }) => {
      const enabled = row.original.teleconsultationEnabled;
      return (
        <Badge
          variant={enabled ? 'default' : 'secondary'}
          className={cn(
            'text-xs',
            enabled ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' : '',
          )}
        >
          {enabled ? 'Activée' : 'Désactivée'}
        </Badge>
      );
    },
    enableSorting: true,
    size: 120,
  };
}

/**
 * Colonne "Ville / Localisation".
 */
function colCity(): ColumnDef<DoctorRequest> {
  return {
    accessorKey: 'city',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Ville" icon={MapPin} />,
    cell: ({ row }) => {
      const city = row.original.city;
      const address = row.original.address;
      if (!city && !address) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex flex-col gap-0.5">
          {city && <span className="text-sm">{city}</span>}
          {address && <span className="text-muted-foreground line-clamp-1 text-xs">{address}</span>}
        </div>
      );
    },
    enableSorting: true,
    size: 180,
  };
}

/**
 * Colonne "Documents" (affiche un lien vers le justificatif si présent).
 */
function colDocuments(actions?: DoctorRequestRowActions): ColumnDef<DoctorRequest> {
  return {
    id: 'documents',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Justificatif" icon={FileText} />
    ),
    cell: ({ row }) => {
      const req = row.original;
      const docUrl = req.serviceDocumentUrl;
      if (!docUrl) return <span className="text-muted-foreground">—</span>;
      if (actions?.onDownloadDocument) {
        return (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            onClick={() => actions.onDownloadDocument?.(req)}
          >
            <FileText className="h-3 w-3" />
            Télécharger
          </Button>
        );
      }
      return (
        <a
          href={docUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary text-xs underline underline-offset-2"
        >
          Voir document
        </a>
      );
    },
    enableSorting: false,
    size: 110,
  };
}

/**
 * Colonne "Jours en attente" .
 */
function colDaysPending(getDaysPending?: (req: DoctorRequest) => number): ColumnDef<DoctorRequest> {
  return {
    id: 'daysPending',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="En attente" icon={Clock} />
    ),
    cell: ({ row }) => {
      const days = getDaysPending ? getDaysPending(row.original) : undefined;
      if (days === undefined) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex items-center gap-1">
          <AlertCircle
            className={cn('h-3 w-3', days > 7 ? 'text-amber-500' : 'text-muted-foreground')}
          />
          <span className="text-sm">
            {days} {days === 1 ? 'jour' : 'jours'}
          </span>
        </div>
      );
    },
    enableSorting: true,
    sortingFn: (rowA, rowB) => {
      const a = getDaysPending ? getDaysPending(rowA.original) : 0;
      const b = getDaysPending ? getDaysPending(rowB.original) : 0;
      return a - b;
    },
    size: 100,
  };
}

/**
 * Colonne des actions (pour les deux variantes).
 * Construit la configuration `RowActionsConfig` à partir des callbacks `DoctorRequestRowActions`.
 */
function colActions(actions?: DoctorRequestRowActions): ColumnDef<DoctorRequest> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const request = row.original;
      const customActions: CustomRowAction<DoctorRequest>[] = [];

      if (actions?.onViewDetails) {
        customActions.push({
          label: 'Voir le détail',
          icon: <Eye className="mr-2 h-4 w-4" />,
          onClick: (r) => actions.onViewDetails!(r),
        });
      }
      if (actions?.onContact) {
        customActions.push({
          label: 'Contacter',
          icon: <MessageSquare className="mr-2 h-4 w-4" />,
          onClick: (r) => actions.onContact!(r),
        });
      }
      if (actions?.onApprove && request.status === 'PENDING') {
        customActions.push({
          label: 'Approuver',
          icon: <CheckSquare className="mr-2 h-4 w-4" />,
          onClick: (r) => actions.onApprove!(r),
        });
      }
      if (actions?.onReject && request.status === 'PENDING') {
        customActions.push({
          label: 'Rejeter',
          icon: <XSquare className="mr-2 h-4 w-4" />,
          onClick: (r) => actions.onReject!(r),
        });
      }
      if (actions?.onMarkPending && request.status !== 'PENDING') {
        customActions.push({
          label: 'Marquer comme en attente',
          icon: <Clock className="mr-2 h-4 w-4" />,
          onClick: (r) => actions.onMarkPending!(r),
        });
      }

      const rowActionsConfig: RowActionsConfig<DoctorRequest> = {
        customActions,
        // Pas de suppression/édition générique ici, car les actions sont métier.
      };
      return <DataTableRowActions row={request} actions={rowActionsConfig} />;
    },
    enableSorting: false,
    enableHiding: false,
    size: 70,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Fonction principale d'obtention des colonnes
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Génère les colonnes pour le tableau des demandes d’inscription des médecins.
 *
 * @param options - Options de configuration
 * @returns Tableau de colonnes TanStack Table
 */
export function getDoctorRequestColumns({
  variant = 'admin',
  actions,
  enrichments = {},
  columnConfig = {},
  extraColumns = [],
  hiddenColumns = [],
}: DoctorRequestColumnsOptions = {}): ColumnDef<DoctorRequest>[] {
  const { getDaysPending } = enrichments;
  const {
    showSpecialization = true,
    showLicenseNumber = true,
    showFee = true,
    showTeleconsultation = true,
    showLocation = true,
    showDaysPending = true,
    showDocuments = true,
    showActions = true,
  } = columnConfig;

  const hiddenSet = new Set(hiddenColumns);

  // Colonnes communes aux deux variantes
  const commonColumns: ColumnDef<DoctorRequest>[] = [];

  // Demandeur (obligatoire)
  if (!hiddenSet.has('firstName') && !hiddenSet.has('lastName')) {
    commonColumns.push(colRequesterInfo());
  }

  // Statut
  if (!hiddenSet.has('status')) {
    commonColumns.push(colStatus());
  }

  // Date de demande
  if (!hiddenSet.has('requestedAt')) {
    commonColumns.push(colRequestedDate());
  }

  // Date de traitement (admin seulement)
  if (variant === 'admin' && !hiddenSet.has('processedAt')) {
    commonColumns.push(colProcessedDate());
  }

  // Spécialité
  if (showSpecialization && !hiddenSet.has('specialization')) {
    commonColumns.push(colSpecialization());
  }

  // N° licence (admin seulement, ou si demandé)
  if (variant === 'admin' && showLicenseNumber && !hiddenSet.has('licenseNumber')) {
    commonColumns.push(colLicenseNumber());
  }

  // Honoraires
  if (showFee && !hiddenSet.has('consultationFee')) {
    commonColumns.push(colConsultationFee());
  }

  // Téléconsultation
  if (showTeleconsultation && !hiddenSet.has('teleconsultationEnabled')) {
    commonColumns.push(colTeleconsultation());
  }

  // Localisation (ville + adresse)
  if (showLocation && !hiddenSet.has('city')) {
    commonColumns.push(colCity());
  }

  // Jours en attente (si enrichissement fourni)
  if (showDaysPending && !hiddenSet.has('daysPending') && getDaysPending) {
    commonColumns.push(colDaysPending(getDaysPending));
  }

  // Document justificatif
  if (showDocuments && !hiddenSet.has('documents')) {
    commonColumns.push(colDocuments(actions));
  }

  // Actions
  if (showActions && actions && Object.keys(actions).some((k) => k !== 'onDownloadDocument')) {
    commonColumns.push(colActions(actions));
  }

  // Colonnes supplémentaires
  commonColumns.push(...extraColumns);

  return commonColumns;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pré‑sets pour l’administration
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonnes pour le dashboard administrateur (gestion des demandes d’inscription).
 * Affiche toutes les informations utiles pour l’approbation/rejet.
 */
export function getAdminDoctorRequestColumns(
  actions?: DoctorRequestRowActions,
  enrichments?: DoctorRequestEnrichments,
): ColumnDef<DoctorRequest>[] {
  return getDoctorRequestColumns({
    variant: 'admin',
    actions,
    enrichments,
    columnConfig: {
      showSpecialization: true,
      showLicenseNumber: true,
      showFee: true,
      showTeleconsultation: true,
      showLocation: true,
      showDaysPending: true,
      showDocuments: true,
    },
  });
}

/**
 *
 * @param actions
 * @param enrichments
 * @returns
 */
export function getRecentsDoctorRequestColumns(
  actions?: DoctorRequestRowActions,
  enrichments?: DoctorRequestEnrichments,
): ColumnDef<DoctorRequest>[] {
  return getDoctorRequestColumns({
    variant: 'admin',
    actions,
    enrichments,
    columnConfig: {
      showSpecialization: false,
      showLicenseNumber: false,
      showFee: true,
      showTeleconsultation: false,
      showLocation: false,
      showDaysPending: false,
      showDocuments: false,
      showActions: false,
    },
    hiddenColumns: ['processedAt'],
  });
}

/**
 * Colonnes simplifiées pour une vue publique ou de suivi léger (par exemple, liste de mes demandes).
 */
export function getSimpleDoctorRequestColumns(
  actions?: DoctorRequestRowActions,
  enrichments?: DoctorRequestEnrichments,
): ColumnDef<DoctorRequest>[] {
  return getDoctorRequestColumns({
    variant: 'simple',
    actions,
    enrichments,
    columnConfig: {
      showSpecialization: true,
      showLicenseNumber: false,
      showFee: false,
      showTeleconsultation: true,
      showLocation: true,
      showDaysPending: true,
      showDocuments: false,
    },
  });
}
