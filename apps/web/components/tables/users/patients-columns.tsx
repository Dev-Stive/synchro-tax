/* eslint-disable @typescript-eslint/no-explicit-any */
// src/components/tables/users/patients-columns.tsx

/**
 * @module tables/users/patients-columns
 * @description
 * Colonnes pour le tableau des patients (Patient) – deux variantes :
 * - `simple`   : affichage riche avec avatar, nom, téléphone, date de naissance (avec âge),
 *                taille, poids, groupe sanguin, allergies, maladies chroniques,
 *                prescriptions actives, observance, rendez-vous, alertes, statut.
 * - `editable` : cellules éditables pour la gestion CRUD complète des données patient.
 *
 * Chaque colonne possède un `accessorKey` ou un `id` fixe, permettant le tri,
 * le filtrage et la personnalisation de visibilité via `columnVisibility`.
 *
 * Les enrichissements (nombre de prescriptions, prochaine prise, observance, etc.)
 * sont passés par des fonctions de rappel pour ne jamais coder de données mockées.
 *
 * Les actions de ligne sont gérées par `DataTableRowActions` avec des actions
 * communes à toutes les lignes (voir `PatientRowActions`).
 *
 * @author Stive Junior
 * @version 4.0.0
 *
 * @example
 * ```tsx
 * // Variante simple pour le dashboard médecin
 * const columns = getPatientColumns({
 *   variant: 'simple',
 *   actions: {
 *     onViewDetails: (patient) => navigate(`/patients/${patient.id}`),
 *     onContact: (patient) => openWhatsApp(patient.phone),
 *     onPrescribe: (patient) => openPrescriptionModal(patient),
 *   },
 *   enrichments: {
 *     getPrescriptionCount: (p) => p.activePrescriptions?.length ?? 0,
 *     getNextDoseAt: (p) => p.nextDoseAt,
 *     getAdherenceRate: (p) => p.adherenceRate,
 *     getAppointmentCount: (p) => p.upcomingAppointmentsCount,
 *     getAlertsCount: (p) => p.activeAlertsCount,
 *   },
 * });
 *
 * // Variante editable pour l'administration
 * const columns = getPatientColumns({
 *   variant: 'editable',
 *   onUpdatePatient: async (patient, updates) => updatePatient(patient.id, updates),
 *   actions: {
 *     onDelete: async (patient) => deletePatient(patient.id),
 *     onEdit: (patient) => openEditModal(patient),
 *   },
 * });
 * ```
 */

import type { ColumnDef } from '@tanstack/react-table';
import { format, differenceInDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  Ruler,
  Weight,
  Droplet,
  User as UserIcon,
  Phone,
  Mail,
  Calendar,
  Pill,
  Activity,
  AlertTriangle,
  Eye,
  MessageSquare,
  Clock,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { DataTableRowActions } from '@/components/tables/data-table-row-actions';
import {
  createEditableColumn,
  createBadgeColumn,
  createAvatarWithTextColumn,
  createAvatarColumn,
} from '@/components/tables/factory';
import {
  emailSchema,
  nameSchema,
  phoneSchema,
  isoDateSchema,
  bloodTypeSchema,
} from '@/lib/validators/base.validator';
import { BloodType } from '@/types/enums';
import { cn, getAge } from '@/lib/utils';
import type { RowActionsConfig, CustomRowAction } from '@/components/tables/types';
import type { PatientRowActions, PatientColumnsOptions, PatientEnrichments } from './types';
import type { PatientListItem as Patient } from '@/types/Dto/patient.dto';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers d'affichage
// ─────────────────────────────────────────────────────────────────────────────

/** Couleur de badge pour l'observance */
function adherenceColor(rate: number): string {
  if (rate >= 80) return 'text-emerald-600 dark:text-emerald-400';
  if (rate >= 60) return 'text-amber-600 dark:text-amber-400';
  if (rate >= 40) return 'text-orange-600 dark:text-orange-400';
  return 'text-red-600 dark:text-red-400';
}

/** Couleur de la barre d'observance */
function progressColor(rate: number): string {
  if (rate >= 80) return 'bg-emerald-500';
  if (rate >= 60) return 'bg-amber-500';
  if (rate >= 40) return 'bg-orange-500';
  return 'bg-red-500';
}

// ─────────────────────────────────────────────────────────────────────────────
// Colonnes communes (utilisées dans les deux variantes)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonne avatar simple (pour variante editable).
 */
function colAvatar(): ColumnDef<Patient> {
  return createAvatarColumn({
    accessorKey: 'avatarUrl',
    title: 'Profil',
    getInitials: (p) => {
      const fn = (p as any).firstName;
      const ln = (p as any).lastName;
      if (fn && ln) return `${fn[0]}${ln[0]}`.toUpperCase();
      const full = (p as any).fullName || '';
      const parts = full.split(' ').filter(Boolean);
      return parts.length >= 2
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : full.slice(0, 2).toUpperCase();
    },
    getAvatarUrl: (p) => p.avatarUrl,
    enableSorting: false,
    size: 70,
  });
}

/**
 * Colonne "Statut" (actif/inactif) avec badge – utilisée dans les deux variantes.
 */
function colStatus(): ColumnDef<Patient> {
  return createBadgeColumn<Patient>({
    accessorKey: 'isActive',
    title: 'Statut',
    getColor: (value) => (value ? 'success' : 'secondary'),
    getLabel: (value) => (value ? 'Actif' : 'Inactif'),
    enableSorting: true,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Colonnes pour la variante 'simple' (affichage riche, chaque donnée dans sa colonne)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonne principale : Avatar + Nom + Téléphone + Badge chronique éventuel.
 * Utilise la factory `createAvatarWithTextColumn`.
 */
function colPatientInfoSimple(): ColumnDef<Patient> {
  return createAvatarWithTextColumn<Patient>({
    accessorKey: 'firstName',
    title: 'Patient',
    getAvatarUrl: (patient) => patient.avatarUrl,
    getInitials: (patient) => {
      const fn = (patient as any).firstName;
      const ln = (patient as any).lastName;
      if (fn && ln) return `${fn[0]}${ln[0]}`.toUpperCase();
      const full = (patient as any).fullName || '';
      const parts = full.split(' ').filter(Boolean);
      return parts.length >= 2
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : full.slice(0, 2).toUpperCase();
    },
    getPrimaryText: (patient) =>
      (patient as any).fullName ||
      `${(patient as any).firstName || ''} ${(patient as any).lastName || ''}`.trim(),
    getSecondaryText: (patient) => (patient as any).telephone || (patient as any).phone,
    getBadge: (patient) =>
      patient.chronicDiseases?.length
        ? { label: 'Chronique', colorClass: 'bg-amber-50 text-amber-700' }
        : undefined,
    avatarSize: 'md',
    enableSorting: true,
    size: 200,
  });
}

/**
 * Colonne "Date de naissance" avec âge.
 */
function colDateOfBirthSimple(): ColumnDef<Patient> {
  return {
    accessorKey: 'dateOfBirth',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Date de naissance" icon={Calendar} />
    ),
    cell: ({ row }) => {
      const dob = row.original.dateOfBirth;
      if (!dob) return <span className="text-muted-foreground">—</span>;
      const date = new Date(dob);
      const age = getAge(dob);
      return (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm">{format(date, 'dd/MM/yyyy')}</span>
          {age !== null && <span className="text-muted-foreground text-[10px]">{age} ans</span>}
        </div>
      );
    },
    enableSorting: true,
    size: 130,
  };
}

/**
 * Colonne "Taille (cm)".
 */
function colHeightSimple(): ColumnDef<Patient> {
  return {
    accessorKey: 'height',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Taille" icon={Ruler} />,
    cell: ({ row }) => {
      const h = row.original.height;
      if (!h) return <span className="text-muted-foreground">—</span>;
      return <span>{h} cm</span>;
    },
    enableSorting: true,
    size: 90,
  };
}

/**
 * Colonne "Poids (kg)".
 */
function colWeightSimple(): ColumnDef<Patient> {
  return {
    accessorKey: 'weight',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Poids" icon={Weight} />,
    cell: ({ row }) => {
      const w = row.original.weight;
      if (!w) return <span className="text-muted-foreground">—</span>;
      return <span>{w} kg</span>;
    },
    enableSorting: true,
    size: 90,
  };
}

/**
 * Colonne "Groupe sanguin".
 */
function colBloodTypeSimple(): ColumnDef<Patient> {
  return {
    accessorKey: 'bloodType',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Groupe sanguin" icon={Droplet} />
    ),
    cell: ({ row }) => {
      const bt = row.original.bloodType;
      if (!bt) return <span className="text-muted-foreground">—</span>;
      return (
        <Badge
          variant="outline"
          className="bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
        >
          {bt}
        </Badge>
      );
    },
    enableSorting: true,
    size: 110,
  };
}

/**
 * Colonne "Allergies" (avec badges individuels).
 */
function colAllergiesSimple(): ColumnDef<Patient> {
  return {
    accessorKey: 'allergies',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Allergies" />,
    cell: ({ row }) => {
      const allergies = row.original.allergies || [];
      if (allergies.length === 0) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex max-w-[200px] flex-wrap gap-1">
          {allergies.map((allergy, index) => (
            <Badge
              key={index}
              variant="outline"
              className="border-border bg-amber-50 text-[10px] text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
            >
              {allergy}
            </Badge>
          ))}
        </div>
      );
    },
    enableSorting: false,
    size: 180,
  };
}

/**
 * Colonne "Maladies chroniques" (badges).
 */
function colChronicDiseasesSimple(): ColumnDef<Patient> {
  return {
    id: 'chronicDiseases',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Pathologies chroniques" />
    ),
    cell: ({ row }) => {
      const diseases = row.original.chronicDiseases || [];
      if (diseases.length === 0) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex flex-wrap gap-1">
          {diseases.slice(0, 2).map((d) => (
            <Badge key={d} variant="outline" className="border-border text-[10px]">
              {d}
            </Badge>
          ))}
          {diseases.length > 2 && (
            <Badge variant="outline" className="border-border text-[10px]">
              +{diseases.length - 2}
            </Badge>
          )}
        </div>
      );
    },
    enableSorting: false,
    size: 200,
  };
}

/**
 * Colonne "Prescriptions actives" : nombre + prochaine prise (via callbacks).
 */
function colActivePrescriptionsSimple(
  getCount?: (patient: Patient) => number,
  getNextDose?: (patient: Patient) => Date | string | null | undefined,
): ColumnDef<Patient> {
  return {
    id: 'prescriptionCount',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Traitements actifs" icon={Pill} />
    ),
    cell: ({ row }) => {
      const count = getCount ? getCount(row.original) : (row.original as any).prescriptionCount;
      if (!count || count === 0) return <span className="text-muted-foreground">Aucun</span>;
      const nextDoseRaw = getNextDose
        ? getNextDose(row.original)
        : (row.original as any).nextDoseAt;
      let nextDoseDisplay = null;
      if (nextDoseRaw) {
        const nextDate = nextDoseRaw instanceof Date ? nextDoseRaw : new Date(nextDoseRaw);
        if (!isNaN(nextDate.getTime())) {
          const isToday = differenceInDays(nextDate, new Date()) === 0;
          nextDoseDisplay = (
            <div className="text-muted-foreground flex items-center gap-1 text-[10px]">
              <Clock className="size-2.5" />
              <span>Prochaine prise : {format(nextDate, 'HH:mm', { locale: fr })}</span>
              {isToday && <span className="text-primary">(aujourd'hui)</span>}
            </div>
          );
        }
      }
      return (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <Pill className="text-primary size-3" />
            <span className="text-sm font-medium">{count} prescription(s)</span>
          </div>
          {nextDoseDisplay}
        </div>
      );
    },
    enableSorting: true,
    sortingFn: (rowA, rowB) => {
      const a = getCount
        ? getCount(rowA.original)
        : ((rowA.original as any).prescriptionCount ?? 0);
      const b = getCount
        ? getCount(rowB.original)
        : ((rowB.original as any).prescriptionCount ?? 0);
      return a - b;
    },
    size: 180,
  };
}

/**
 * Colonne "Observance globale" (barre + pourcentage).
 */
function colAdherenceSimple(
  getRate?: (patient: Patient) => number | undefined,
): ColumnDef<Patient> {
  return {
    id: 'adherenceRate',
    accessorKey: '',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Observance" icon={Activity} />
    ),
    cell: ({ row }) => {
      const rate = getRate ? getRate(row.original) : (row.original as any).adherenceRate;
      if (rate === undefined) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="flex min-w-[100px] items-center gap-2">
          <div className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
            <div
              className={cn('h-full rounded-full transition-all', progressColor(rate))}
              style={{ width: `${rate}%` }}
            />
          </div>
          <span
            className={cn('w-8 text-right text-xs font-bold tabular-nums', adherenceColor(rate))}
          >
            {rate}%
          </span>
        </div>
      );
    },
    enableSorting: true,
    size: 130,
  };
}

/**
 * Colonne "Rendez-vous à venir".
 */
function colAppointmentCountSimple(getCount?: (patient: Patient) => number): ColumnDef<Patient> {
  return {
    id: 'appointmentCount',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Rendez-vous" icon={Calendar} />
    ),
    cell: ({ row }) => {
      const count = getCount
        ? getCount(row.original)
        : ((row.original as any).appointmentCount ?? 0);
      if (count === 0) return <span className="text-muted-foreground">Aucun</span>;
      return (
        <Badge variant="secondary" className="font-mono text-xs">
          {count} à venir
        </Badge>
      );
    },
    enableSorting: true,
    sortingFn: (rowA, rowB) => {
      const a = getCount ? getCount(rowA.original) : ((rowA.original as any).appointmentCount ?? 0);
      const b = getCount ? getCount(rowB.original) : ((rowB.original as any).appointmentCount ?? 0);
      return a - b;
    },
    size: 110,
  };
}

/**
 * Colonne "Alertes actives".
 */
function colAlertsCountSimple(getCount?: (patient: Patient) => number): ColumnDef<Patient> {
  return {
    id: 'alertsCount',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Alertes" icon={AlertTriangle} />
    ),
    cell: ({ row }) => {
      const count = getCount ? getCount(row.original) : ((row.original as any).alertsCount ?? 0);
      if (count === 0) return <span className="text-muted-foreground">—</span>;
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700 dark:bg-red-950/40">
          {count} active{count > 1 ? 's' : ''}
        </Badge>
      );
    },
    enableSorting: true,
    size: 100,
  };
}

/**
 * Colonne "Statut" pour la variante simple (réutilise la colonne commune).
 */
function colStatusSimple(): ColumnDef<Patient> {
  return colStatus();
}

/**
 * Colonne d'actions pour la variante 'simple'.
 * Construit la configuration `RowActionsConfig` à partir des callbacks `PatientRowActions`.
 */
function colActionsSimple(actions?: PatientRowActions): ColumnDef<Patient> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const patient = row.original;
      const customActions: CustomRowAction<Patient>[] = [];

      if (actions?.onViewDetails) {
        customActions.push({
          label: 'Voir le profil',
          icon: <Eye className="mr-2 h-4 w-4" />,
          onClick: (p) => actions.onViewDetails!(p),
        });
      }
      if (actions?.onContact) {
        customActions.push({
          label: 'Contacter',
          icon: <MessageSquare className="mr-2 h-4 w-4" />,
          onClick: (p) => actions.onContact!(p),
        });
      }

      if (actions?.onViewPrescriptions) {
        customActions.push({
          label: 'Historique',
          icon: <Pill className="mr-2 h-4 w-4" />,
          onClick: (p) => actions.onViewPrescriptions!(p),
        });
      }

      const rowActionsConfig: RowActionsConfig<Patient> = {
        customActions,
      };

      return <DataTableRowActions row={patient} actions={rowActionsConfig} />;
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
 * Génère les colonnes éditables (prénom, nom, email, téléphone, date naissance,
 * groupe sanguin, taille, poids, allergies, maladies chroniques, statut).
 * Utilise `createEditableColumn` de la factory.
 */
function getEditableColumns(
  onUpdatePatient?: (patient: Patient, updates: Partial<Patient>) => Promise<void>,
): ColumnDef<Patient>[] {
  const defaultUpdate = async (row: Patient, value: any, field: keyof Patient) => {
    if (onUpdatePatient) await onUpdatePatient(row, { [field]: value });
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
      accessorKey: 'dateOfBirth',
      title: 'Date de naissance',
      icon: Calendar,
      editType: 'date',
      schema: isoDateSchema,
      format: (val) => (val ? format(new Date(val), 'dd/MM/yyyy') : ''),
      onSave: (row, val) => defaultUpdate(row, val, 'dateOfBirth'),
      size: 130,
    }),
    createEditableColumn({
      accessorKey: 'bloodType',
      title: 'Groupe sanguin',
      icon: Droplet,
      editType: 'select',
      options: Object.values(BloodType).map((bt) => ({ label: bt, value: bt })),
      schema: bloodTypeSchema,
      onSave: (row, val) => defaultUpdate(row, val, 'bloodType'),
      size: 130,
    }),
    createEditableColumn({
      accessorKey: 'height',
      title: 'Taille (cm)',
      icon: Ruler,
      editType: 'number',
      min: 50,
      max: 300,
      onSave: (row, val) => defaultUpdate(row, val, 'height'),
      size: 110,
    }),
    createEditableColumn({
      accessorKey: 'weight',
      title: 'Poids (kg)',
      icon: Weight,
      editType: 'number',
      min: 10,
      max: 500,
      onSave: (row, val) => defaultUpdate(row, val, 'weight'),
      size: 110,
    }),
    {
      accessorKey: 'allergies',
      header: 'Allergies',
      cell: ({ row }) => (row.original.allergies || []).join(', ') || '—',
      enableSorting: false,
      size: 180,
    },
    {
      accessorKey: 'chronicDiseases',
      header: 'Maladies chroniques',
      cell: ({ row }) => (row.original.chronicDiseases || []).join(', ') || '—',
      enableSorting: false,
      size: 200,
    },
    colStatus(),
  ];
}

/**
 * Colonne d'actions pour la variante 'editable' (uniquement modifier/supprimer + éventuellement voir détail).
 */
function colActionsEditable(actions?: PatientRowActions): ColumnDef<Patient> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const patient = row.original;
      const customActions: CustomRowAction<Patient>[] = [];

      if (actions?.onViewDetails) {
        customActions.push({
          label: 'Voir le profil',
          icon: <Eye className="mr-2 h-4 w-4" />,
          onClick: (p) => actions.onViewDetails!(p),
        });
      }

      const rowActionsConfig: RowActionsConfig<Patient> = {
        customActions,
      };

      return <DataTableRowActions row={patient} actions={rowActionsConfig} />;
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
 * Génère les colonnes pour le tableau des patients en fonction de la variante.
 *
 * @param options - Options de configuration
 * @returns Tableau de colonnes TanStack Table
 */
export function getPatientColumns({
  variant = 'simple',
  actions,
  onUpdatePatient,
  enrichments = {},
  columnConfig = {},
  extraColumns = [],
  hiddenColumns = [],
}: PatientColumnsOptions = {}): ColumnDef<Patient>[] {
  const {
    getPrescriptionCount,
    getNextDoseAt,
    getAdherenceRate,
    getAppointmentCount,
    getAlertsCount,
  } = enrichments;

  const {
    showBloodType = true,
    showHeight = true,
    showWeight = true,
    showAllergies = true,
    showChronicDiseases = true,
    showActivePrescriptions = true,
    showAdherence = true,
    showAppointments = false,
    showAlerts = false,
    showStatus = true,
  } = columnConfig;

  const hiddenSet = new Set(hiddenColumns);

  if (variant === 'editable') {
    const editableCols = getEditableColumns(onUpdatePatient);
    const filtered: ColumnDef<Patient>[] = [];
    for (const col of editableCols) {
      const accessorKey = (col as any).accessorKey;
      const id = (col as any).id;
      if (!hiddenSet.has(accessorKey) && !hiddenSet.has(id)) {
        filtered.push(col);
      }
    }
    if (actions && actions.onViewDetails) {
      filtered.push(colActionsEditable(actions));
    }
    filtered.push(...extraColumns);
    return filtered;
  }

  // Mode simple
  const simpleCols: ColumnDef<Patient>[] = [];

  // Colonne principale (avatar + nom + téléphone)
  if (!hiddenSet.has('firstName') && !hiddenSet.has('lastName') && !hiddenSet.has('phone')) {
    simpleCols.push(colPatientInfoSimple());
  }

  /* Email
  if (!hiddenSet.has('email')) {
    simpleCols.push(colEmailSimple());
  }*/

  // Date de naissance
  if (!hiddenSet.has('dateOfBirth')) {
    simpleCols.push(colDateOfBirthSimple());
  }

  // Taille
  if (showHeight && !hiddenSet.has('height')) {
    simpleCols.push(colHeightSimple());
  }

  // Poids
  if (showWeight && !hiddenSet.has('weight')) {
    simpleCols.push(colWeightSimple());
  }

  // Groupe sanguin
  if (showBloodType && !hiddenSet.has('bloodType')) {
    simpleCols.push(colBloodTypeSimple());
  }

  // Allergies
  if (showAllergies && !hiddenSet.has('allergies')) {
    simpleCols.push(colAllergiesSimple());
  }

  // Maladies chroniques
  if (showChronicDiseases && !hiddenSet.has('chronicDiseases')) {
    simpleCols.push(colChronicDiseasesSimple());
  }

  // Prescriptions actives
  if (showActivePrescriptions && !hiddenSet.has('prescriptionCount')) {
    simpleCols.push(colActivePrescriptionsSimple(getPrescriptionCount, getNextDoseAt));
  }

  // Observance
  if (showAdherence && !hiddenSet.has('adherenceRate')) {
    simpleCols.push(colAdherenceSimple(getAdherenceRate));
  }

  // Rendez-vous
  if (showAppointments && !hiddenSet.has('appointmentCount')) {
    simpleCols.push(colAppointmentCountSimple(getAppointmentCount));
  }

  // Alertes
  if (showAlerts && !hiddenSet.has('alertsCount')) {
    simpleCols.push(colAlertsCountSimple(getAlertsCount));
  }

  // Statut
  if (showStatus && !hiddenSet.has('isActive')) {
    simpleCols.push(colStatusSimple());
  }

  // Actions
  if (actions && Object.keys(actions).some((k) => k !== 'onUpdatePatient')) {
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
 * Colonnes pour le dashboard médecin (variante simple avec toutes les infos pertinentes).
 */
export function getDoctorPatientColumns(
  actions?: PatientRowActions,
  enrichments?: PatientEnrichments,
): ColumnDef<Patient>[] {
  return getPatientColumns({
    variant: 'simple',
    actions,
    enrichments,
    columnConfig: {
      showBloodType: true,
      showHeight: true,
      showWeight: true,
      showAllergies: true,
      showChronicDiseases: true,
      showActivePrescriptions: true,
      showAdherence: true,
      showAppointments: true,
      showAlerts: true,
      showStatus: true,
    },
  });
}

/**
 * Colonnes pour la page d'administration (variante editable).
 */
export function getAdminPatientColumns(
  onUpdatePatient: (patient: Patient, updates: Partial<Patient>) => Promise<void>,
  actions?: PatientRowActions,
): ColumnDef<Patient>[] {
  return getPatientColumns({
    variant: 'editable',
    onUpdatePatient,
    actions,
  });
}
