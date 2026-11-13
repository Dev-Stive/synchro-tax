/* eslint-disable @typescript-eslint/no-explicit-any */
// src/components/tables/users/doctors-columns.tsx

/**
 * @module tables/users/doctors-columns
 * @description
 * Colonnes pour le tableau des médecins (Doctor) – deux variantes :
 * - `simple`   : affichage riche avec avatar, nom, spécialité, licence, localisation,
 *                honoraires, téléconsultation, indicateurs de performance (nb patients,
 *                nb rendez-vous, note moyenne), disponibilités résumées.
 * - `editable` : cellules éditables pour la gestion CRUD complète des données médecin.
 *
 * Chaque colonne possède un `accessorKey` ou un `id` fixe, permettant le tri,
 * le filtrage et la personnalisation de visibilité via `columnVisibility`.
 *
 * Les enrichissements (nombre de patients, rendez-vous à venir, note, disponibilités)
 * sont passés par des fonctions de rappel pour ne jamais coder de données mockées.
 *
 * Les actions de ligne sont gérées par `DataTableRowActions` avec des actions
 * communes à toutes les lignes (voir `DoctorRowActions`).
 *
 * @author Stive Junior
 * @version 2.0.0
 *
 * @example
 * ```tsx
 * // Variante simple pour le dashboard admin / annuaire médecins
 * const columns = getDoctorColumns({
 *   variant: 'simple',
 *   actions: {
 *     onViewDetails: (doctor) => navigate(`/doctors/${doctor.id}`),
 *     onContact: (doctor) => openWhatsApp(doctor.phone),
 *     onEdit: (doctor) => openEditModal(doctor),
 *   },
 *   enrichments: {
 *     getPatientCount: (d) => d.patientCount ?? 0,
 *     getUpcomingAppointments: (d) => d.upcomingAppointmentsCount,
 *     getAverageRating: (d) => d.averageRating,
 *     getAvailabilitySummary: (d) => d.availabilitySummary,
 *   },
 * });
 *
 * // Variante editable pour l'administration
 * const columns = getDoctorColumns({
 *   variant: 'editable',
 *   onUpdateDoctor: async (doctor, updates) => updateDoctor(doctor.id, updates),
 *   actions: {
 *     onDelete: async (doctor) => deleteDoctor(doctor.id),
 *     onViewDetails: (doctor) => navigate(`/doctors/${doctor.id}`),
 *   },
 * });
 * ```
 */

import type { ColumnDef } from '@tanstack/react-table';
import {
  Stethoscope,
  Award,
  MapPin,
  DollarSign,
  Video,
  User as UserIcon,
  Mail,
  Phone,
  Calendar,
  Users,
  Star,
  Clock,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Eye,
  Pencil,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { DataTableRowActions } from '@/components/tables/data-table-row-actions';
import {
  createEditableColumn,
  createAvatarColumn,
  createAvatarWithTextColumn,
} from '@/components/tables/factory';
import {
  emailSchema,
  nameSchema,
  phoneSchema,
  positiveNumber,
} from '@/lib/validators/base.validator';
import { cn } from '@/lib/utils';
import type { RowActionsConfig, CustomRowAction } from '@/components/tables/types';
import type { DoctorRowActions, DoctorColumnsOptions, DoctorEnrichments } from './types';
import type { DoctorListItem as Doctor } from '@/types/Dto/doctor.dto';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers d'affichage
// ─────────────────────────────────────────────────────────────────────────────

/** Formate le tarif de consultation en FCFA */
function formatFee(fee?: number): string {
  if (fee === undefined || fee === null) return '—';
  return new Intl.NumberFormat('fr-FR').format(fee) + ' FCFA';
}

/** Note moyenne en étoiles (texte) */
function formatRating(rating?: number): string {
  if (rating === undefined || rating === null) return '—';
  return rating.toFixed(1) + ' / 5';
}

/** Couleur de badge pour la note */
function ratingColor(rating?: number): string {
  if (!rating) return 'text-muted-foreground';
  if (rating >= 4.5) return 'text-emerald-600 dark:text-emerald-400';
  if (rating >= 3.5) return 'text-amber-600 dark:text-amber-400';
  return 'text-red-600 dark:text-red-400';
}

/** Icône de statut actif/inactif */
function StatusIcon({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
  ) : (
    <XCircle className="h-3.5 w-3.5 text-red-500" />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Colonnes communes (utilisées dans les deux variantes)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonne avatar simple (pour variante editable).
 */
function colAvatar(): ColumnDef<Doctor> {
  return createAvatarColumn({
    accessorKey: 'avatarUrl',
    title: 'Profil',
    getInitials: (d) => `${d.firstName[0]}${d.lastName[0]}`.toUpperCase(),
    getAvatarUrl: (d) => d.avatarUrl,
    enableSorting: false,
    size: 70,
  });
}

/**
 * Colonne "Statut" (actif/inactif) avec badge – utilisée dans les deux variantes.
 */
function colStatus(): ColumnDef<Doctor> {
  return {
    accessorKey: 'isActive',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Statut" />,
    cell: ({ row }) => {
      const isActive = row.original.isActive;
      return (
        <div className="flex items-center gap-1.5">
          <StatusIcon isActive={isActive} />
          <span
            className={cn('text-xs font-medium', isActive ? 'text-emerald-700' : 'text-red-700')}
          >
            {isActive ? 'Actif' : 'Inactif'}
          </span>
        </div>
      );
    },
    enableSorting: true,
    size: 100,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Colonnes pour la variante 'simple' (affichage riche)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonne principale : Avatar + Nom + Spécialité + Téléconsultation (badge).
 * Utilise la factory `createAvatarWithTextColumn`.
 */
function colDoctorInfoSimple(): ColumnDef<Doctor> {
  return createAvatarWithTextColumn<Doctor>({
    accessorKey: 'firstName',
    title: 'Médecin',
    getAvatarUrl: (doctor) => doctor.avatarUrl,
    getInitials: (doctor) => `${doctor.firstName[0]}${doctor.lastName[0]}`.toUpperCase(),
    getPrimaryText: (doctor) => `Dr. ${doctor.firstName} ${doctor.lastName}`,
    getSecondaryText: (doctor) => doctor.specialization,

    avatarSize: 'md',
    enableSorting: true,
    size: 240,
  });
}

/**
 * Colonne "Spécialité" (texte simple) – utilisée si on ne veut pas l'afficher dans la colonne principale.
 * Note : si `showSpecialization` est vrai, la spécialité est déjà affichée dans `colDoctorInfoSimple`, donc cette colonne est redondante et généralement masquée. Elle est fournie au cas où on voudrait une colonne dédiée à la spécialité avec tri indépendant.
 */
function colSpecializationSimple(): ColumnDef<Doctor> {
  return {
    accessorKey: 'specialization',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Spécialité" icon={Stethoscope} />
    ),
    cell: ({ row }) => {
      const spec = row.original.specialization;
      if (!spec) return <span className="text-muted-foreground">—</span>;
      return (
        <Badge className="text-xs" variant="outline">
          {spec}
        </Badge>
      );
    },
    enableSorting: true,
    size: 160,
  };
}
/**
 * Colonne "Email".
 */
function colEmailSimple(): ColumnDef<Doctor> {
  return {
    accessorKey: 'email',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Email" icon={Mail} />,
    cell: ({ row }) => <span className="text-sm">{row.original.email}</span>,
    enableSorting: true,
    size: 200,
  };
}

/**
 * Colonne "Téléphone".
 */
function colPhoneSimple(): ColumnDef<Doctor> {
  return {
    accessorKey: 'phone',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Téléphone" icon={Phone} />
    ),
    cell: ({ row }) => {
      const phone = row.original.phone;
      if (!phone) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex items-center gap-1">
          <Phone className="text-muted-foreground h-3 w-3" />
          <span className="text-sm">{phone}</span>
        </div>
      );
    },
    enableSorting: true,
    size: 140,
  };
}

/**
 * Colonne "Numéro de licence".
 */
function colLicenseNumberSimple(): ColumnDef<Doctor> {
  return {
    accessorKey: 'licenseNumber',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="N° licence" icon={Award} />
    ),
    cell: ({ row }) => {
      const license = row.original.licenseNumber;
      if (!license) return <span className="text-muted-foreground">—</span>;
      return (
        <Badge variant="outline" className="font-mono text-xs">
          {license}
        </Badge>
      );
    },
    enableSorting: true,
    size: 140,
  };
}

/**
 * Colonne "Adresse / Localisation".
 */
function colAddressSimple(): ColumnDef<Doctor> {
  return {
    accessorKey: 'address',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Adresse" icon={MapPin} />,
    cell: ({ row }) => {
      const addr = row.original.address;
      const city = row.original.city;
      if (!addr && !city) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex flex-col gap-0.5">
          {addr && <span className="text-sm">{addr}</span>}
          {city && <span className="text-muted-foreground text-xs">{city}</span>}
        </div>
      );
    },
    enableSorting: true,
    size: 200,
  };
}

/**
 * Colonne "Honoraires (FCFA)".
 */
function colConsultationFeeSimple(): ColumnDef<Doctor> {
  return {
    accessorKey: 'consultationFee',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Honoraires" icon={DollarSign} />
    ),
    cell: ({ row }) => {
      const fee = row.original.consultationFee;
      if (!fee) return <span className="text-muted-foreground">—</span>;
      return <span className="font-medium tabular-nums">{formatFee(fee)}</span>;
    },
    enableSorting: true,
    size: 120,
  };
}

/**
 * Colonne "Téléconsultation" (badge oui/non).
 */
function colTeleconsultationSimple(): ColumnDef<Doctor> {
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
          {enabled ? 'Disponible' : 'Indisponible'}
        </Badge>
      );
    },
    enableSorting: true,
    size: 130,
  };
}

/**
 * Colonne "Nombre de patients suivis".
 */
function colPatientCountSimple(getCount?: (doctor: Doctor) => number): ColumnDef<Doctor> {
  return {
    id: 'patientCount',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Patients" icon={Users} />,
    cell: ({ row }) => {
      const count = getCount ? getCount(row.original) : (row.original as any).patientCount;
      if (!count) return <span className="text-muted-foreground">0</span>;
      return (
        <div className="flex items-center gap-1">
          <Users className="text-muted-foreground h-3 w-3" />
          <span className="text-sm font-medium">{count}</span>
        </div>
      );
    },
    enableSorting: true,
    sortingFn: (rowA, rowB) => {
      const a = getCount ? getCount(rowA.original) : ((rowA.original as any).patientCount ?? 0);
      const b = getCount ? getCount(rowB.original) : ((rowB.original as any).patientCount ?? 0);
      return a - b;
    },
    size: 100,
  };
}

/**
 * Colonne "Note moyenne" (étoiles /5).
 */
function colRatingSimple(getRating?: (doctor: Doctor) => number): ColumnDef<Doctor> {
  return {
    id: 'averageRating',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Note" icon={Star} />,
    cell: ({ row }) => {
      const rating = getRating
        ? getRating(row.original)
        : ((row.original as any).averageRating ?? 0);
      if (!rating) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex items-center gap-1">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span className={cn('text-sm font-medium', ratingColor(rating))}>
            {formatRating(rating)}
          </span>
        </div>
      );
    },
    enableSorting: true,
    size: 100,
  };
}

/**
 * Colonne "Disponibilités" (résumé textuel).
 */
function colAvailabilitySimple(
  getSummary?: (doctor: Doctor) => string,
  isAvailableToday?: (doctor: Doctor) => boolean,
): ColumnDef<Doctor> {
  return {
    id: 'availabilitySummary',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Disponibilités" icon={Clock} />
    ),
    cell: ({ row }) => {
      const summary = getSummary
        ? getSummary(row.original)
        : ((row.original as any).availabilitySummary ?? '');
      const availableToday = isAvailableToday
        ? isAvailableToday(row.original)
        : ((row.original as any).availableToday ?? false);
      if (!summary && !availableToday) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex flex-col gap-0.5">
          {summary && <span className="text-xs">{summary}</span>}
          {availableToday && (
            <Badge
              variant="outline"
              className="w-fit border-0 bg-emerald-50 text-[10px] text-emerald-700"
            >
              Disponible aujourd'hui
            </Badge>
          )}
        </div>
      );
    },
    enableSorting: false,
    size: 160,
  };
}

/**
 * Colonne de statut (réutilise la colonne commune).
 */
function colStatusSimple(): ColumnDef<Doctor> {
  return colStatus();
}

/**
 * Colonne d'actions pour la variante 'simple'.
 * Construit la configuration `RowActionsConfig` à partir des callbacks `DoctorRowActions`.
 */
function colActionsSimple(actions?: DoctorRowActions): ColumnDef<Doctor> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const doctor = row.original;
      const customActions: CustomRowAction<Doctor>[] = [];

      if (actions?.onViewDetails) {
        customActions.push({
          label: 'Voir le profil',
          icon: <Eye className="mr-2 h-4 w-4" />,
          onClick: (d) => actions.onViewDetails!(d),
        });
      }
      if (actions?.onContact) {
        customActions.push({
          label: 'Contacter',
          icon: <MessageSquare className="mr-2 h-4 w-4" />,
          onClick: (d) => actions.onContact!(d),
        });
      }

      if (actions?.onBookAppointment) {
        customActions.push({
          label: 'Prendre rendez-vous',
          icon: <Calendar className="mr-2 h-4 w-4" />,
          onClick: (d) => actions.onBookAppointment!(d),
        });
      }
      if (actions?.onEdit) {
        customActions.push({
          label: 'Modifier',
          icon: <Pencil className="mr-2 h-4 w-4" />,
          onClick: (d) => actions.onEdit!(d),
        });
      }

      const rowActionsConfig: RowActionsConfig<Doctor> = {
        customActions,
        onEdit: actions?.onEdit,
      };

      return <DataTableRowActions row={doctor} actions={rowActionsConfig} />;
    },
    enableSorting: false,
    enableHiding: false,
    size: 50,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Colonnes pour la variante 'editable' (cellules éditables)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Génère les colonnes éditables (prénom, nom, email, téléphone, spécialité,
 * licence, adresse, honoraires, téléconsultation, statut).
 * Utilise `createEditableColumn` de la factory.
 */
function getEditableColumns(
  onUpdateDoctor?: (doctor: Doctor, updates: Partial<Doctor>) => Promise<void>,
): ColumnDef<Doctor>[] {
  const defaultUpdate = async (row: Doctor, value: any, field: keyof Doctor) => {
    if (onUpdateDoctor) await onUpdateDoctor(row, { [field]: value });
    else console.warn(`Aucun gestionnaire pour ${String(field)}`);
  };

  return [
    colAvatar(),
    createEditableColumn({
      accessorKey: 'firstName',
      title: 'Prénom',
      icon: UserIcon,
      editType: 'text',
      schema: nameSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'firstName'),
      size: 140,
    }),
    createEditableColumn({
      accessorKey: 'lastName',
      title: 'Nom',
      icon: UserIcon,
      editType: 'text',
      schema: nameSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'lastName'),
      size: 140,
    }),
    createEditableColumn({
      accessorKey: 'email',
      title: 'Email',
      icon: Mail,
      editType: 'email',
      schema: emailSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'email'),
      size: 220,
    }),
    createEditableColumn({
      accessorKey: 'phone',
      title: 'Téléphone',
      icon: Phone,
      editType: 'phone',
      schema: phoneSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'phone'),
      size: 150,
    }),
    createEditableColumn({
      accessorKey: 'specialization',
      title: 'Spécialité',
      icon: Stethoscope,
      editType: 'text',
      placeholder: 'Cardiologie, Pédiatrie...',
      onSave: (row, val) => defaultUpdate(row, val, 'specialization'),
      size: 180,
    }),
    createEditableColumn({
      accessorKey: 'licenseNumber',
      title: 'N° licence',
      icon: Award,
      editType: 'text',
      onSave: (row, val) => defaultUpdate(row, val, 'licenseNumber'),
      size: 150,
    }),
    createEditableColumn({
      accessorKey: 'address',
      title: 'Adresse',
      icon: MapPin,
      editType: 'textarea',
      onSave: (row, val) => defaultUpdate(row, val, 'address'),
      size: 220,
    }),
    createEditableColumn({
      accessorKey: 'consultationFee',
      title: 'Honoraire (FCFA)',
      icon: DollarSign,
      editType: 'number',
      min: 0,
      step: 500,
      unit: 'FCFA',
      schema: positiveNumber,
      onSave: (row, val) => defaultUpdate(row, val, 'consultationFee'),
      size: 140,
    }),
    createEditableColumn({
      accessorKey: 'teleconsultationEnabled',
      title: 'Téléconsultation',
      icon: Video,
      editType: 'switch',
      onSave: (row, val) => defaultUpdate(row, val, 'teleconsultationEnabled'),
      size: 130,
    }),
    colStatus(),
  ];
}

/**
 * Colonne d'actions pour la variante 'editable' (modifier/supprimer + voir détail).
 */
function colActionsEditable(actions?: DoctorRowActions): ColumnDef<Doctor> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const doctor = row.original;
      const customActions: CustomRowAction<Doctor>[] = [];

      if (actions?.onViewDetails) {
        customActions.push({
          label: 'Voir le profil',
          icon: <Eye className="mr-2 h-4 w-4" />,
          onClick: (d) => actions.onViewDetails!(d),
        });
      }
      if (actions?.onContact) {
        customActions.push({
          label: 'Contacter',
          icon: <MessageSquare className="mr-2 h-4 w-4" />,
          onClick: (d) => actions.onContact!(d),
        });
      }

      const rowActionsConfig: RowActionsConfig<Doctor> = {
        customActions,
        onEdit: actions?.onEdit,
      };

      return <DataTableRowActions row={doctor} actions={rowActionsConfig} />;
    },
    enableSorting: false,
    enableHiding: false,
    size: 50,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Fonction principale d'obtention des colonnes
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Génère les colonnes pour le tableau des médecins en fonction de la variante.
 *
 * @param options - Options de configuration
 * @returns Tableau de colonnes TanStack Table
 */
export function getDoctorColumns({
  variant = 'simple',
  actions,
  onUpdateDoctor,
  enrichments = {},
  columnConfig = {},
  extraColumns = [],
  hiddenColumns = [],
}: DoctorColumnsOptions = {}): ColumnDef<Doctor>[] {
  const { getPatientCount, getAverageRating, getAvailabilitySummary, isAvailableToday } =
    enrichments;

  const {
    showSpecialization = true,
    showLicenseNumber = true,
    showAddress = true,
    showConsultationFee = true,
    showTeleconsultation = true,
    showPatientCount = true,
    showRating = true,
    showAvailability = true,
    showStatus = true,
  } = columnConfig;

  const hiddenSet = new Set(hiddenColumns);

  if (variant === 'editable') {
    const editableCols = getEditableColumns(onUpdateDoctor);
    const filtered: ColumnDef<Doctor>[] = [];
    for (const col of editableCols) {
      const accessorKey = (col as any).accessorKey;
      const id = (col as any).id;
      if (!hiddenSet.has(accessorKey) && !hiddenSet.has(id)) {
        filtered.push(col);
      }
    }
    if (actions && (actions.onEdit || actions.onViewDetails)) {
      filtered.push(colActionsEditable(actions));
    }
    filtered.push(...extraColumns);
    return filtered;
  }

  // Mode simple
  const simpleCols: ColumnDef<Doctor>[] = [];

  // Colonne principale (avatar + nom + spécialité + badge téléconsultation)
  if (!hiddenSet.has('firstName') && !hiddenSet.has('lastName')) {
    simpleCols.push(colDoctorInfoSimple());
  }

  // Email
  if (!hiddenSet.has('email')) {
    simpleCols.push(colEmailSimple());
  }

  // Téléphone
  if (!hiddenSet.has('phone')) {
    simpleCols.push(colPhoneSimple());
  }

  // Spécialité (déjà dans la colonne principale, mais peut être affichée séparément si demandé)
  if (showSpecialization && !hiddenSet.has('specialization')) {
    simpleCols.push(colSpecializationSimple());
  }

  // Licence
  if (showLicenseNumber && !hiddenSet.has('licenseNumber')) {
    simpleCols.push(colLicenseNumberSimple());
  }

  // Adresse
  if (showAddress && !hiddenSet.has('address')) {
    simpleCols.push(colAddressSimple());
  }

  // Honoraires
  if (showConsultationFee && !hiddenSet.has('consultationFee')) {
    simpleCols.push(colConsultationFeeSimple());
  }

  // Téléconsultation
  if (showTeleconsultation && !hiddenSet.has('teleconsultationEnabled')) {
    simpleCols.push(colTeleconsultationSimple());
  }

  // Nombre de patients
  if (showPatientCount && !hiddenSet.has('patientCount')) {
    simpleCols.push(colPatientCountSimple(getPatientCount));
  }

  // Note moyenne
  if (showRating && !hiddenSet.has('averageRating')) {
    simpleCols.push(colRatingSimple(getAverageRating));
  }

  // Disponibilités
  if (showAvailability && !hiddenSet.has('availabilitySummary')) {
    simpleCols.push(colAvailabilitySimple(getAvailabilitySummary, isAvailableToday));
  }

  // Statut
  if (showStatus && !hiddenSet.has('isActive')) {
    simpleCols.push(colStatusSimple());
  }

  // Actions
  if (actions && Object.keys(actions).some((k) => k !== 'onUpdateDoctor')) {
    simpleCols.push(colActionsSimple(actions));
  }

  // Colonnes supplémentaires
  simpleCols.push(...extraColumns);

  return simpleCols;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pré-sets pour usage courant
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonnes pour l'annuaire des médecins (vue patient/public).
 * Affiche les informations pertinentes pour la prise de rendez-vous.
 */
export function getPublicDoctorColumns(
  actions?: DoctorRowActions,
  enrichments?: DoctorEnrichments,
): ColumnDef<Doctor>[] {
  return getDoctorColumns({
    variant: 'simple',
    actions,
    enrichments,
    columnConfig: {
      showSpecialization: true,
      showLicenseNumber: false,
      showAddress: true,
      showConsultationFee: true,
      showTeleconsultation: true,
      showPatientCount: false,
      showRating: true,
      showAvailability: true,
      showStatus: false,
      showLastActivity: false,
    },
  });
}

/**
 * Colonnes pour le dashboard administrateur (gestion des médecins).
 * Affiche toutes les colonnes utiles à l'admin.
 */
export function getAdminDoctorColumns(
  actions?: DoctorRowActions,
  enrichments?: DoctorEnrichments,
): ColumnDef<Doctor>[] {
  return getDoctorColumns({
    variant: 'simple',
    actions,
    enrichments,
    columnConfig: {
      showSpecialization: true,
      showLicenseNumber: true,
      showAddress: true,
      showConsultationFee: true,
      showTeleconsultation: true,
      showPatientCount: true,
      showRating: true,
      showAvailability: true,
      showStatus: true,
    },
  });
}

/**
 * Colonnes pour la vue editable (CRUD complet) en administration.
 */
export function getEditableDoctorColumns(
  onUpdateDoctor: (doctor: Doctor, updates: Partial<Doctor>) => Promise<void>,
  actions?: DoctorRowActions,
): ColumnDef<Doctor>[] {
  return getDoctorColumns({
    variant: 'editable',
    onUpdateDoctor,
    actions,
  });
}
