/* eslint-disable @typescript-eslint/no-explicit-any */
// src/components/tables/users/users-columns.tsx

/**
 * @module tables/users/users-columns
 * @description
 * Colonnes pour le tableau générique des utilisateurs VitaCare — deux variantes :
 *
 * - `simple`   : affichage riche avec avatar, nom complet, email, téléphone, rôle (badge coloré),
 *                statut (actif/inactif), email vérifié (badge), date de création, dernière connexion
 *                (relative), actions contextuelles selon le rôle de l'utilisateur.
 *
 * - `editable` : cellules modifiables inline pour la gestion CRUD complète des utilisateurs.
 *                Utilise `createEditableColumn` de la factory pour chaque champ éditable.
 *
 * ## Architecture
 *
 * Ce module suit exactement le même pattern que `patients-columns.tsx` et `doctors-columns.tsx` :
 * - Fonctions de colonnes individuelles préfixées `col*`
 * - Options configurables via `UserColumnsOptions`
 * - Enrichissements via `UserEnrichments` pour les données calculées (sessions, activités, etc.)
 * - Pré-sets exportés pour chaque contexte courant (admin, médecin, pharmacien, etc.)
 *
 * ## Colonnes disponibles
 *
 * | Colonne            | Variante | Description                                      |
 * |--------------------|----------|--------------------------------------------------|
 * | `avatar`           | both     | Avatar + Nom + Email (colonne principale)        |
 * | `email`            | editable | Champ email éditable                             |
 * | `phone`            | both     | Numéro de téléphone                              |
 * | `role`             | both     | Rôle (badge coloré par rôle)                     |
 * | `isActive`         | both     | Statut actif/inactif (badge)                     |
 * | `isEmailVerified`  | simple   | Email vérifié (badge / icône)                    |
 * | `createdAt`        | simple   | Date d'inscription (format lisible + âge)        |
 * | `lastLoginAt`      | simple   | Dernière connexion (temps relatif)               |
 * | `sessionCount`     | simple   | Nombre de sessions actives (enrichissement)      |
 * | `actions`          | both     | Menu d'actions contextuelles                     |
 *
 * @see {@link PatientColumnsOptions} Pattern identique pour les patients
 * @see {@link DoctorColumnsOptions} Pattern identique pour les médecins
 * @see {@link https://tanstack.com/table/v8} TanStack Table v8
 * @see {@link https://ui.shadcn.com/docs/components/data-table} ShadCN DataTable
 *
 * @author Stive Junior
 * @version 1.0.0
 *
 * @example
 * ```tsx
 * // Variante simple pour le dashboard admin
 * const columns = getUserColumns({
 *   variant: 'simple',
 *   actions: {
 *     onViewDetails: (user) => navigate(`/admin/users/${user.id}`),
 *     onEdit: (user) => openEditModal(user),
 *     onToggleActive: async (user) => toggleUserActive(user.id),
 *     onDelete: async (user) => deleteUser(user.id),
 *   },
 *   enrichments: {
 *     getSessionCount: (u) => u.activeSessions ?? 0,
 *     getLastActivity: (u) => u.lastActivityAt,
 *   },
 * });
 *
 * // Variante editable pour l'administration complète
 * const columns = getUserColumns({
 *   variant: 'editable',
 *   onUpdateUser: async (user, updates) => updateUser(user.id, updates),
 *   actions: {
 *     onDelete: async (user) => deleteUser(user.id),
 *   },
 * });
 * ```
 */

import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { format, formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  User as UserIcon,
  Mail,
  Phone,
  Shield,
  ShieldCheck,
  ShieldOff,
  Eye,
  Pencil,
  UserX,
  UserCheck,
  MessageSquare,
  Clock,
  Calendar,
  Activity,
  CheckCircle2,
  XCircle,
  Stethoscope,
  Pill,
  HeartPulse,
  Monitor,
  Layers,
  CircleDot,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { DataTableRowActions } from '@/components/tables/data-table-row-actions';
import {
  createEditableColumn,
  createAvatarColumn,
  createAvatarWithTextColumn,
} from '@/components/tables/factory';
import { emailSchema, nameSchema, phoneSchema } from '@/lib/validators/base.validator';
import { UserRole } from '@/types/enums';
import type { User } from '@/types/models';
import { cn } from '@/lib/utils';
import type { RowActionsConfig, CustomRowAction } from '@/components/tables/types';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES SPÉCIFIQUES AUX UTILISATEURS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @interface UserRowActions
 * @description
 * Callbacks d'actions disponibles pour chaque ligne d'utilisateur.
 * Toutes les propriétés sont optionnelles — seuls les callbacks fournis
 * génèrent les entrées de menu correspondantes dans `DataTableRowActions`.
 *
 * @property onViewDetails  - Ouvrir le profil complet de l'utilisateur
 * @property onEdit         - Ouvrir le formulaire d'édition
 * @property onContact      - Contacter l'utilisateur (email, WhatsApp, etc.)
 * @property onToggleActive - Basculer le statut actif/inactif
 * @property onResetPassword - Déclencher une réinitialisation de mot de passe
 * @property onVerifyEmail   - Forcer la vérification de l'email
 * @property onImpersonate   - Se connecter en tant qu'utilisateur (admin uniquement)
 * @property onDelete        - Supprimer définitivement le compte
 */
export interface UserRowActions {
  /** Voir le profil complet de l'utilisateur */
  onViewDetails?: (user: User) => void;
  /** Ouvrir le formulaire d'édition */
  onEdit?: (user: User) => void;
  /** Contacter l'utilisateur */
  onContact?: (user: User) => void;
  /** Basculer le statut actif/inactif */
  onToggleActive?: (user: User) => Promise<void>;
  /** Réinitialiser le mot de passe */
  onResetPassword?: (user: User) => Promise<void>;
  /** Forcer la vérification de l'email */
  onVerifyEmail?: (user: User) => Promise<void>;
  /** Se connecter en tant qu'utilisateur (superadmin) */
  onImpersonate?: (user: User) => void;
  /** Supprimer le compte */
  onDelete?: (user: User) => Promise<void>;
}

/**
 * @interface UserEnrichments
 * @description
 * Données supplémentaires calculées ou issues d'API que le parent peut injecter
 * pour enrichir l'affichage des colonnes.
 *
 * Toutes les fonctions sont optionnelles. Si absentes, les colonnes affichent "—"
 * ou une valeur par défaut neutre.
 *
 * @property getSessionCount    - Nombre de sessions actives de l'utilisateur
 * @property getLastActivity    - Date de dernière activité (distinct de lastLoginAt)
 * @property getLinkedProfileId - ID du profil lié (Doctor.id, Patient.id, etc.)
 * @property getNotifCount      - Nombre de notifications non lues
 */
export interface UserEnrichments {
  /**
   * Nombre de sessions actives.
   * Affiché dans la colonne "Sessions" avec un badge de couleur.
   */
  getSessionCount?: (user: User) => number;

  /**
   * Date de la dernière activité (ex: dernière action en base).
   * Peut différer de `lastLoginAt` si l'utilisateur a agi via API.
   */
  getLastActivity?: (user: User) => Date | string | null | undefined;

  /**
   * ID du profil métier lié à cet utilisateur.
   * Permet d'afficher un lien direct vers le profil Patient / Doctor / Pharmacist.
   */
  getLinkedProfileId?: (user: User) => string | null | undefined;

  /**
   * Nombre de notifications non lues.
   * Affiché comme badge rouge sur l'avatar ou en colonne dédiée.
   */
  getNotifCount?: (user: User) => number;
}

/**
 * @interface UserColumnConfig
 * @description
 * Configuration fine de la visibilité des colonnes.
 * Toutes les colonnes sont visibles par défaut (`true`).
 * Passer `false` pour masquer une colonne spécifique.
 *
 * @property showPhone          - Afficher la colonne téléphone
 * @property showRole           - Afficher le badge de rôle
 * @property showStatus         - Afficher le statut actif/inactif
 * @property showEmailVerified  - Afficher le badge "Email vérifié"
 * @property showCreatedAt      - Afficher la date d'inscription
 * @property showLastLogin      - Afficher la dernière connexion
 * @property showSessions       - Afficher le nombre de sessions actives
 * @property showActions        - Afficher la colonne d'actions
 */
export interface UserColumnConfig {
  showPhone?: boolean;
  showRole?: boolean;
  showStatus?: boolean;
  showEmailVerified?: boolean;
  showCreatedAt?: boolean;
  showLastLogin?: boolean;
  showSessions?: boolean;
  showActions?: boolean;
}

/**
 * @interface UserColumnsOptions
 * @description
 * Options complètes pour la génération des colonnes utilisateur.
 *
 * @property variant         - 'simple' (lecture riche) ou 'editable' (cellules modifiables)
 * @property actions         - Callbacks d'actions pour chaque ligne
 * @property onUpdateUser    - Callback de mise à jour (variante editable uniquement)
 * @property enrichments     - Données calculées supplémentaires
 * @property columnConfig    - Configuration de visibilité des colonnes
 * @property extraColumns    - Colonnes supplémentaires ajoutées en fin de tableau
 * @property hiddenColumns   - Liste de colonnes à masquer par leur accessorKey ou id
 */
export interface UserColumnsOptions {
  /**
   * Variante d'affichage.
   * - `simple`   : colonnes en lecture seule, riches en informations visuelles
   * - `editable` : cellules modifiables inline pour le CRUD
   * @default 'simple'
   */
  variant?: 'simple' | 'editable';

  /** Callbacks d'actions pour les lignes (toutes variantes) */
  actions?: UserRowActions;

  /**
   * Callback de mise à jour (variante `editable` uniquement).
   * Appelé après validation de chaque cellule modifiée.
   * @param user    - L'utilisateur original
   * @param updates - Les champs mis à jour (Partial<User>)
   */
  onUpdateUser?: (user: User, updates: Partial<User>) => Promise<void>;

  /** Enrichissements — données supplémentaires injectées par le parent */
  enrichments?: UserEnrichments;

  /** Configuration fine de la visibilité des colonnes */
  columnConfig?: UserColumnConfig;

  /**
   * Colonnes supplémentaires ajoutées après les colonnes standard.
   * Utile pour ajouter des métriques spécifiques à un contexte.
   */
  extraColumns?: ColumnDef<User>[];

  /**
   * Colonnes à masquer par leur `accessorKey` ou `id`.
   * @example ['phone', 'createdAt']
   */
  hiddenColumns?: Array<keyof User | 'sessionCount' | 'lastActivity'>;
}

// ─────────────────────────────────────────────────────────────────────────────
// CONFIGURATION VISUELLE DES RÔLES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @constant ROLE_CONFIG
 * @description
 * Configuration visuelle (couleurs, libellé, icône) pour chaque rôle utilisateur.
 * Utilisée dans les colonnes `role` et la colonne principale avatar.
 *
 * @example
 * ```tsx
 * const cfg = ROLE_CONFIG[user.role];
 * <Badge className={cfg.badgeClass}>{cfg.label}</Badge>
 * ```
 */
export const ROLE_CONFIG: Record<
  string,
  {
    label: string;
    badgeClass: string;
    iconClass: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  [UserRole.ADMIN]: {
    label: 'Administrateur',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300',
    iconClass: 'text-purple-600',
    icon: ({ className }) => <Shield className={className} />,
  },
  [UserRole.DOCTOR]: {
    label: 'Médecin',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
    iconClass: 'text-blue-600',
    icon: ({ className }) => <Stethoscope className={className} />,
  },
  [UserRole.PATIENT]: {
    label: 'Patient',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
    iconClass: 'text-emerald-600',
    icon: ({ className }) => <HeartPulse className={className} />,
  },
  [UserRole.PHARMACIST]: {
    label: 'Pharmacien',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300',
    iconClass: 'text-teal-600',
    icon: ({ className }) => <Pill className={className} />,
  },
  [UserRole.NURSE]: {
    label: 'Infirmier(ère)',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300',
    iconClass: 'text-orange-600',
    icon: ({ className }) => <Activity className={className} />,
  },
};

/** Fallback si le rôle est inconnu */
const ROLE_CONFIG_DEFAULT = {
  label: 'Utilisateur',
  badgeClass: 'bg-muted text-muted-foreground',
  iconClass: 'text-muted-foreground',
  icon: ({ className }: { className?: string }) => <UserIcon className={className} />,
};

/**
 * Retourne les initiales à partir du prénom et du nom.
 * @internal
 */
function getInitials(user: User): string {
  return `${(user.firstName ?? '')[0] ?? ''}${(user.lastName ?? '')[0] ?? ''}`.toUpperCase();
}

// ─────────────────────────────────────────────────────────────────────────────
// COLONNES COMMUNES (simple + editable)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonne avatar seul (pour variante editable — compacte).
 * Affiche uniquement l'avatar avec les initiales en fallback.
 * @internal
 */
function colAvatar(): ColumnDef<User> {
  return createAvatarColumn({
    accessorKey: 'avatarUrl',
    title: 'Profil',
    getInitials: (u) => getInitials(u),
    getAvatarUrl: (u) => u.avatarUrl,
    enableSorting: false,
    size: 64,
  });
}

/**
 * Colonne "Statut" — badge actif (vert) / inactif (gris).
 * Utilisée dans les deux variantes.
 * @internal
 */
function colStatus(): ColumnDef<User> {
  return {
    accessorKey: 'isActive',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Statut" />,
    cell: ({ row }) => {
      const active = row.original.isActive;
      return (
        <div className="flex items-center gap-1.5">
          {active ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
          ) : (
            <XCircle className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
          )}
          <span
            className={cn(
              'text-xs font-medium',
              active ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
            )}
          >
            {active ? 'Actif' : 'Inactif'}
          </span>
        </div>
      );
    },
    enableSorting: true,
    size: 90,
    filterFn: (row, id, value: string[]) => value.includes(String(row.getValue(id))),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// COLONNES VARIANTE SIMPLE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonne principale : Avatar (48px) + Nom complet + Email.
 *
 * Affiche :
 * - Avatar circulaire avec initiales en fallback (fond selon le rôle)
 * - Nom complet (`firstName lastName`) en texte principal
 * - Email en sous-texte grisé
 * - Badge de rôle aligné à droite (si `showRole` actif dans les options)
 * - Indicateur de sessions actives (point rouge si > 0, via enrichissement)
 *
 * @internal
 */
function colUserInfoSimple(): ColumnDef<User> {
  return createAvatarWithTextColumn<User>({
    accessorKey: 'firstName',
    title: 'Utilisateur',
    getAvatarUrl: (u) => u.avatarUrl,
    getInitials: (u) => getInitials(u),
    getPrimaryText: (u) => `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || '—',
    getSecondaryText: (u) => u.email,
    getBadge: (u) => {
      const roleCfg = ROLE_CONFIG[u.role] ?? ROLE_CONFIG_DEFAULT;
      return { label: roleCfg.label, colorClass: roleCfg.badgeClass };
    },
    avatarSize: 'md',
    enableSorting: true,
    size: 240,
  });
}

/**
 * Colonne "Téléphone" — numéro formaté + lien tel: au clic.
 *
 * Affiche "—" si le téléphone est absent.
 * @internal
 */
function colPhoneSimple(): ColumnDef<User> {
  return {
    accessorKey: 'phone',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Téléphone" icon={Phone} />
    ),
    cell: ({ row }) => {
      const phone = row.original.phone;
      if (!phone) return <span className="text-muted-foreground text-xs">—</span>;
      return (
        <div className="flex items-center gap-1.5 text-xs">
          <Phone className="text-muted-foreground h-3 w-3 shrink-0" aria-hidden="true" />
          <a
            href={`tel:${phone}`}
            className="hover:text-primary transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {phone}
          </a>
        </div>
      );
    },
    enableSorting: false,
    size: 140,
  };
}

/**
 * Colonne "Rôle" — badge coloré avec icône représentative.
 *
 * ## Couleurs par rôle
 * - Admin      : violet (`purple-*`)
 * - Médecin    : bleu (`blue-*`)
 * - Patient    : vert émeraude (`emerald-*`)
 * - Pharmacien : teal (`teal-*`)
 * - Infirmier  : orange (`orange-*`)
 * - Inconnu    : gris muted
 *
 * @internal
 */
function colRoleSimple(): ColumnDef<User> {
  return {
    accessorKey: 'role',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Rôle" icon={Layers} />,
    cell: ({ row }) => {
      const role = row.original.role;
      const cfg = ROLE_CONFIG[role] ?? ROLE_CONFIG_DEFAULT;
      const RoleIcon = cfg.icon;

      return (
        <Badge
          variant="outline"
          className={cn('gap-1.5 border-0 text-xs font-medium', cfg.badgeClass)}
        >
          <RoleIcon className={cn('h-3 w-3 shrink-0', cfg.iconClass)} />
          {cfg.label}
        </Badge>
      );
    },
    enableSorting: true,
    size: 150,
    filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
  };
}

/**
 * Colonne "Email vérifié" — badge ou icône indiquant si l'email a été confirmé.
 *
 * Affiche :
 * - ✓ "Vérifié" (vert) si `isEmailVerified === true`
 * - ✗ "Non vérifié" (rouge) si `isEmailVerified === false`
 * - "—" si la valeur est absente
 *
 * @internal
 */
function colEmailVerifiedSimple(): ColumnDef<User> {
  return {
    accessorKey: 'isEmailVerified',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Email vérifié" icon={ShieldCheck} />
    ),
    cell: ({ row }) => {
      const verified = row.original.isEmailVerified;
      if (verified === undefined || verified === null) {
        return <span className="text-muted-foreground text-xs">—</span>;
      }
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex w-fit items-center gap-1.5">
                {verified ? (
                  <>
                    <ShieldCheck
                      className="h-3.5 w-3.5 shrink-0 text-emerald-500"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      Vérifié
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldOff className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      Non vérifié
                    </span>
                  </>
                )}
              </div>
            </TooltipTrigger>
            <TooltipContent className="text-xs">
              {verified
                ? "L'email a été confirmé par l'utilisateur."
                : "L'email n'a pas encore été confirmé."}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    },
    enableSorting: true,
    size: 120,
    filterFn: (row, id, value: string[]) => value.includes(String(row.getValue(id))),
  };
}

/**
 * Colonne "Date d'inscription" — date de création du compte.
 *
 * Affiche :
 * - Date formatée (`dd MMM yyyy`)
 * - Tooltip avec la date complète et l'heure
 *
 * @internal
 */
function colCreatedAtSimple(): ColumnDef<User> {
  return {
    accessorKey: 'createdAt',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Inscrit le" icon={Calendar} />
    ),
    cell: ({ row }) => {
      const raw = row.original.createdAt;
      if (!raw) return <span className="text-muted-foreground text-xs">—</span>;

      const date = new Date(raw);
      if (isNaN(date.getTime())) return <span className="text-muted-foreground text-xs">—</span>;

      const short = format(date, 'd MMM yyyy', { locale: fr });
      const full = format(date, "d MMMM yyyy 'à' HH:mm", { locale: fr });

      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="text-muted-foreground flex cursor-default items-center gap-1.5 text-xs">
                <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="capitalize">{short}</span>
              </div>
            </TooltipTrigger>
            <TooltipContent className="text-xs">{full}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    },
    enableSorting: true,
    size: 120,
  };
}

/**
 * Colonne "Dernière connexion" — temps relatif depuis la dernière connexion.
 *
 * Affiche :
 * - Texte relatif (ex: "il y a 2 heures") si la date est disponible
 * - "Jamais" si `lastLoginAt` est absent
 * - Tooltip avec la date et l'heure précises
 *
 * @internal
 */
function colLastLoginSimple(): ColumnDef<User> {
  return {
    accessorKey: 'lastLoginAt',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Dernière connexion" icon={Clock} />
    ),
    cell: ({ row }) => {
      const raw = row.original.lastLoginAt;

      if (!raw) {
        return <span className="text-muted-foreground text-xs italic">Jamais connecté</span>;
      }

      const date = new Date(raw);
      if (isNaN(date.getTime())) {
        return <span className="text-muted-foreground text-xs">—</span>;
      }

      const relative = formatDistanceToNow(date, { addSuffix: true, locale: fr });
      const full = format(date, "d MMMM yyyy 'à' HH:mm", { locale: fr });

      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="text-muted-foreground flex cursor-default items-center gap-1.5 text-xs">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{relative}</span>
              </div>
            </TooltipTrigger>
            <TooltipContent className="text-xs">{full}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    },
    enableSorting: true,
    size: 160,
  };
}

/**
 * Colonne "Sessions actives" — nombre de sessions en cours (via enrichissement).
 *
 * Affiche :
 * - Badge vert si `count > 0` (ex: "3 actives")
 * - "—" si pas de sessions ou pas d'enrichissement
 *
 * @param getCount - Fonction de rappel retournant le nombre de sessions actives
 * @internal
 */
function colSessionsSimple(getCount?: (user: User) => number): ColumnDef<User> {
  return {
    id: 'sessionCount',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Sessions" icon={Monitor} />
    ),
    cell: ({ row }) => {
      const count = getCount ? getCount(row.original) : ((row.original as any).sessionCount ?? 0);

      if (!count || count === 0) {
        return <span className="text-muted-foreground text-xs">—</span>;
      }

      return (
        <Badge
          variant="outline"
          className="gap-1 border-0 bg-emerald-50 text-[10px] text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
        >
          <CircleDot className="h-2.5 w-2.5 fill-emerald-500 text-emerald-500" aria-hidden="true" />
          {count} active{count > 1 ? 's' : ''}
        </Badge>
      );
    },
    enableSorting: true,
    sortingFn: (rowA, rowB) => {
      const a = getCount ? getCount(rowA.original) : ((rowA.original as any).sessionCount ?? 0);
      const b = getCount ? getCount(rowB.original) : ((rowB.original as any).sessionCount ?? 0);
      return a - b;
    },
    size: 110,
  };
}

/**
 * Colonne "Actions" — menu contextuel pour la variante simple.
 *
 * Génère les entrées de menu en fonction des callbacks fournis dans `actions`.
 * Adaptée à la fois pour les vues admin et les vues médecin (en lecture).
 *
 * @param actions - Callbacks d'actions pour les lignes
 * @internal
 */
function colActionsSimple(actions?: UserRowActions): ColumnDef<User> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const user = row.original;
      const customActions: CustomRowAction<User>[] = [];

      // Voir le profil
      if (actions?.onViewDetails) {
        customActions.push({
          label: 'Voir le profil',
          icon: <Eye className="mr-2 h-4 w-4" />,
          onClick: (u) => actions.onViewDetails!(u),
        });
      }

      // Contacter
      if (actions?.onContact) {
        customActions.push({
          label: 'Contacter',
          icon: <MessageSquare className="mr-2 h-4 w-4" />,
          onClick: (u) => actions.onContact!(u),
        });
      }

      // Modifier
      if (actions?.onEdit) {
        customActions.push({
          label: 'Modifier',
          icon: <Pencil className="mr-2 h-4 w-4" />,
          onClick: (u) => actions.onEdit!(u),
        });
      }

      // Réinitialiser le mot de passe
      if (actions?.onResetPassword) {
        customActions.push({
          label: 'Réinitialiser le mot de passe',
          icon: <ShieldOff className="mr-2 h-4 w-4" />,
          onClick: (u) => actions.onResetPassword!(u),
        });
      }

      // Vérifier l'email (si non vérifié)
      if (actions?.onVerifyEmail && !user.isEmailVerified) {
        customActions.push({
          label: 'Forcer la vérification',
          icon: <ShieldCheck className="mr-2 h-4 w-4" />,
          onClick: (u) => actions.onVerifyEmail!(u),
        });
      }

      // Se connecter en tant qu'utilisateur (impersonate)
      if (actions?.onImpersonate) {
        customActions.push({
          label: 'Se connecter en tant que',
          icon: <UserIcon className="mr-2 h-4 w-4" />,
          onClick: (u) => actions.onImpersonate!(u),
        });
      }

      // Activer / Désactiver
      if (actions?.onToggleActive) {
        const label = user.isActive ? 'Désactiver' : 'Activer';
        const icon = user.isActive ? (
          <UserX className="mr-2 h-4 w-4" />
        ) : (
          <UserCheck className="mr-2 h-4 w-4" />
        );
        customActions.push({
          label,
          icon,
          onClick: (u) => actions.onToggleActive!(u),
          className: user.isActive ? 'text-amber-600' : 'text-emerald-600',
        });
      }

      const rowActionsConfig: RowActionsConfig<User> = {
        customActions,
        onDelete: actions?.onDelete,
        onEdit: actions?.onEdit,
      };

      return <DataTableRowActions row={user} actions={rowActionsConfig} />;
    },
    enableSorting: false,
    enableHiding: false,
    size: 50,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// COLONNES VARIANTE EDITABLE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Génère les colonnes éditables pour la variante `editable`.
 *
 * Colonnes éditables :
 * - `avatarUrl` — avatar non éditable (lecture seule dans le tableau)
 * - `firstName` — prénom
 * - `lastName`  — nom
 * - `email`     — email (validation par schéma Zod)
 * - `phone`     — téléphone
 * - `role`      — rôle (select parmi les rôles disponibles)
 * - `isActive`  — switch actif/inactif
 *
 * @param onUpdateUser - Callback de mise à jour
 * @internal
 */
function getEditableColumns(
  onUpdateUser?: (user: User, updates: Partial<User>) => Promise<void>,
): ColumnDef<User>[] {
  /**
   * Handler générique de mise à jour d'un champ.
   * @internal
   */
  const update = async (row: User, value: any, field: keyof User) => {
    if (onUpdateUser) {
      await onUpdateUser(row, { [field]: value });
    } else {
      console.warn(`[users-columns] Aucun gestionnaire pour le champ "${String(field)}"`);
    }
  };

  return [
    // ── Avatar (lecture seule) ───────────────────────────────────────────
    colAvatar(),

    // ── Prénom ──────────────────────────────────────────────────────────
    createEditableColumn({
      accessorKey: 'firstName',
      title: 'Prénom',
      icon: UserIcon,
      editType: 'text',
      schema: nameSchema,
      placeholder: 'Prénom',
      onSave: (row, val) => update(row, val, 'firstName'),
      size: 130,
    }),

    // ── Nom ─────────────────────────────────────────────────────────────
    createEditableColumn({
      accessorKey: 'lastName',
      title: 'Nom',
      icon: UserIcon,
      editType: 'text',
      schema: nameSchema,
      placeholder: 'Nom de famille',
      onSave: (row, val) => update(row, val, 'lastName'),
      size: 130,
    }),

    // ── Email ────────────────────────────────────────────────────────────
    createEditableColumn({
      accessorKey: 'email',
      title: 'Email',
      icon: Mail,
      editType: 'email',
      schema: emailSchema,
      placeholder: 'adresse@exemple.cm',
      onSave: (row, val) => update(row, val, 'email'),
      size: 220,
    }),

    // ── Téléphone ────────────────────────────────────────────────────────
    createEditableColumn({
      accessorKey: 'phone',
      title: 'Téléphone',
      icon: Phone,
      editType: 'phone',
      schema: phoneSchema,
      placeholder: '+237 6XX XXX XXX',
      onSave: (row, val) => update(row, val, 'phone'),
      size: 150,
    }),

    // ── Rôle ─────────────────────────────────────────────────────────────
    createEditableColumn({
      accessorKey: 'role',
      title: 'Rôle',
      icon: Shield,
      editType: 'select',
      options: Object.entries(ROLE_CONFIG).map(([value, cfg]) => ({
        value,
        label: cfg.label,
      })),
      onSave: (row, val) => update(row, val, 'role'),
      size: 150,
    }),

    // ── Statut actif ──────────────────────────────────────────────────────
    createEditableColumn({
      accessorKey: 'isActive',
      title: 'Actif',
      icon: CheckCircle2,
      editType: 'switch',
      onSave: (row, val) => update(row, val, 'isActive'),
      size: 90,
    }),

    // ── Email vérifié (lecture seule dans la variante editable) ──────────
    colEmailVerifiedSimple(),

    // ── Statut (redondant mais utile pour filtrage) ───────────────────────
    colStatus(),
  ];
}

/**
 * Colonne d'actions pour la variante `editable`.
 * Réduite à : voir le profil + supprimer (les autres actions se font inline).
 * @internal
 */
function colActionsEditable(actions?: UserRowActions): ColumnDef<User> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const user = row.original;
      const customActions: CustomRowAction<User>[] = [];

      if (actions?.onViewDetails) {
        customActions.push({
          label: 'Voir le profil',
          icon: <Eye className="mr-2 h-4 w-4" />,
          onClick: (u) => actions.onViewDetails!(u),
        });
      }

      const rowActionsConfig: RowActionsConfig<User> = {
        customActions,
        onDelete: actions?.onDelete,
        onEdit: actions?.onEdit,
      };

      return <DataTableRowActions row={user} actions={rowActionsConfig} />;
    },
    enableSorting: false,
    enableHiding: false,
    size: 50,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// FONCTION PRINCIPALE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Génère le tableau de colonnes pour le tableau des utilisateurs VitaCare.
 *
 * ## Ordre des colonnes (variante `simple`)
 * 1. Identité (avatar + nom + email)
 * 2. Téléphone
 * 3. Rôle
 * 4. Statut actif/inactif
 * 5. Email vérifié
 * 6. Date d'inscription
 * 7. Dernière connexion
 * 8. Sessions actives (si enrichissement fourni)
 * 9. Actions
 *
 * ## Filtrage des colonnes
 * Utilise `hiddenColumns` pour masquer des colonnes par leur `accessorKey` ou `id`.
 * Utilise `columnConfig` pour désactiver des colonnes par groupe.
 *
 * @param options - {@link UserColumnsOptions} Options de configuration
 * @returns Tableau de `ColumnDef<User>` pour TanStack Table
 *
 * @example
 * ```tsx
 * const columns = getUserColumns({
 *   variant: 'simple',
 *   columnConfig: { showSessions: false, showCreatedAt: false },
 *   actions: { onViewDetails: (u) => navigate(`/users/${u.id}`) },
 * });
 * ```
 */
export function getUserColumns({
  variant = 'simple',
  actions,
  onUpdateUser,
  enrichments = {},
  columnConfig = {},
  extraColumns = [],
  hiddenColumns = [],
}: UserColumnsOptions = {}): ColumnDef<User>[] {
  const { getSessionCount } = enrichments;

  const {
    showPhone = true,
    showRole = true,
    showStatus = true,
    showEmailVerified = true,
    showCreatedAt = true,
    showLastLogin = true,
    showSessions = true,
    showActions = true,
  } = columnConfig;

  // Ensemble des colonnes masquées pour lookups rapides
  const hiddenSet = new Set(hiddenColumns);

  // ── Variante editable ──────────────────────────────────────────────────
  if (variant === 'editable') {
    const editableCols = getEditableColumns(onUpdateUser);

    // Filtrer les colonnes masquées
    const filtered: ColumnDef<User>[] = editableCols.filter((col) => {
      const key = (col as any).accessorKey as string | undefined;
      const id = (col as any).id as string | undefined;
      return !hiddenSet.has(key as any) && !hiddenSet.has(id as any);
    });

    // Ajouter les actions si callbacks présents
    if (actions && (actions.onEdit || actions.onDelete || actions.onViewDetails)) {
      filtered.push(colActionsEditable(actions));
    }

    filtered.push(...extraColumns);
    return filtered;
  }

  // ── Variante simple ────────────────────────────────────────────────────
  const cols: ColumnDef<User>[] = [];

  // 1. Identité principale (avatar + nom + email)
  if (!hiddenSet.has('firstName') && !hiddenSet.has('lastName') && !hiddenSet.has('email')) {
    cols.push(colUserInfoSimple());
  }

  // 2. Téléphone
  if (showPhone && !hiddenSet.has('phone')) {
    cols.push(colPhoneSimple());
  }

  // 3. Rôle
  if (showRole && !hiddenSet.has('role')) {
    cols.push(colRoleSimple());
  }

  // 4. Statut actif/inactif
  if (showStatus && !hiddenSet.has('isActive')) {
    cols.push(colStatus());
  }

  // 5. Email vérifié
  if (showEmailVerified && !hiddenSet.has('isEmailVerified')) {
    cols.push(colEmailVerifiedSimple());
  }

  // 6. Date d'inscription
  if (showCreatedAt && !hiddenSet.has('createdAt')) {
    cols.push(colCreatedAtSimple());
  }

  // 7. Dernière connexion
  if (showLastLogin && !hiddenSet.has('lastLoginAt')) {
    cols.push(colLastLoginSimple());
  }

  // 8. Sessions actives (enrichissement)
  if (showSessions && !hiddenSet.has('sessionCount') && getSessionCount) {
    cols.push(colSessionsSimple(getSessionCount));
  }

  // 9. Actions
  if (showActions && actions && Object.keys(actions).length > 0) {
    cols.push(colActionsSimple(actions));
  }

  // Colonnes supplémentaires
  cols.push(...extraColumns);

  return cols;
}

// ─────────────────────────────────────────────────────────────────────────────
// PRÉ-SETS PAR CONTEXTE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonnes pour le tableau admin complet.
 *
 * Inclut toutes les colonnes disponibles :
 * identité, téléphone, rôle, statut, email vérifié,
 * date d'inscription, dernière connexion, sessions, actions.
 *
 * @param actions      - Callbacks d'actions admin (voir, éditer, désactiver, supprimer, etc.)
 * @param enrichments  - Enrichissements (sessions, dernière activité)
 * @returns Colonnes complètes pour vue admin
 *
 * @example
 * ```tsx
 * const columns = getAdminUserColumns({
 *   onViewDetails: (u) => navigate(`/admin/users/${u.id}`),
 *   onToggleActive: async (u) => toggleActive(u.id),
 *   onDelete: async (u) => deleteUser(u.id),
 * }, { getSessionCount: (u) => u.activeSessions });
 * ```
 */
export function getAdminUserColumns(
  actions?: UserRowActions,
  enrichments?: UserEnrichments,
): ColumnDef<User>[] {
  return getUserColumns({
    variant: 'simple',
    actions,
    enrichments,
    columnConfig: {
      showPhone: true,
      showRole: true,
      showStatus: true,
      showEmailVerified: true,
      showCreatedAt: true,
      showLastLogin: true,
      showSessions: !!enrichments?.getSessionCount,
      showActions: true,
    },
  });
}

/**
 * Colonnes éditables pour la gestion CRUD complète des utilisateurs.
 *
 * Toutes les colonnes sont modifiables inline.
 * Inclut : avatar (lecture), prénom, nom, email, téléphone, rôle, statut actif.
 *
 * @param onUpdateUser - Callback de mise à jour des champs
 * @param actions      - Callbacks d'actions (voir, supprimer)
 * @returns Colonnes éditables pour vue administration CRUD
 *
 * @example
 * ```tsx
 * const columns = getEditableUserColumns(
 *   async (user, updates) => updateUser(user.id, updates),
 *   { onDelete: async (u) => deleteUser(u.id) }
 * );
 * ```
 */
export function getEditableUserColumns(
  onUpdateUser: (user: User, updates: Partial<User>) => Promise<void>,
  actions?: UserRowActions,
): ColumnDef<User>[] {
  return getUserColumns({
    variant: 'editable',
    onUpdateUser,
    actions,
  });
}
