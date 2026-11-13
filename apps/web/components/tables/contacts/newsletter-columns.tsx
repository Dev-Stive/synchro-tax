/**
 * @module tables/contacts/newsletter-columns
 * @description
 * Définitions de colonnes pour le tableau des abonnés à la newsletter (admin).
 *
 * ## Colonnes disponibles
 * - `email`        : Adresse email
 * - `status`       : Actif / Désabonné (badge)
 * - `subscribedAt` : Date d'inscription
 * - `source`       : Source d'inscription (footer, popup, ...)
 * - `actions`      : Désinscrire, réactiver, supprimer
 *
 * @author Stive Junior
 * @version 1.0.0
 *
 * @example
 * ```tsx
 * import { getNewsletterColumns } from '@/components/tables/contacts/newsletter-columns'
 *
 * const columns = getNewsletterColumns({
 *   columnConfig: { showSource: true },
 *   actions: {
 *     onUnsubscribe: async (sub) => await newsletterService.unsubscribe(sub.email),
 *     onDelete: async (sub) => await newsletterService.deleteSubscriber(sub.id),
 *   },
 * });
 * ```
 */

import type { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Mail, UserX, UserCheck, Trash2, Eye, MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import type { NewsletterSubscriptionDTO } from '@/types/Dto/contact.dto';
import { cn } from '@/lib/utils';
import type { NewsletterColumnsOptions } from './types';
import { NEWSLETTER_STATUS_CONFIG } from './types';

// ─────────────────────────────────────────────────────────────────────────────
// Colonnes individuelles
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Colonne "Email" – affiche l'email.
 */
function colEmail(): ColumnDef<NewsletterSubscriptionDTO> {
  return {
    accessorKey: 'email',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Email" icon={Mail} />,
    cell: ({ row }) => (
      <a
        href={`mailto:${row.original.email}`}
        className="text-primary block max-w-[220px] truncate text-sm hover:underline"
      >
        {row.original.email}
      </a>
    ),
    enableSorting: true,
    size: 240,
  };
}

/**
 * Colonne "Statut" – badge actif / désabonné.
 */
function colStatus(): ColumnDef<NewsletterSubscriptionDTO> {
  return {
    accessorKey: 'isActive',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Statut" />,
    cell: ({ row }) => {
      const isActive = row.original.isActive;
      const cfg = isActive ? NEWSLETTER_STATUS_CONFIG.active : NEWSLETTER_STATUS_CONFIG.inactive;
      return (
        <Badge variant="outline" className={cn('text-xs', cfg.colorClass)}>
          {cfg.label}
        </Badge>
      );
    },
    enableSorting: true,
    size: 100,
    filterFn: (row, id, value: boolean[]) => value.includes(row.getValue(id)),
  };
}

/**
 * Colonne "Date d'inscription" – formatée.
 */
function colSubscribedAt(): ColumnDef<NewsletterSubscriptionDTO> {
  return {
    accessorKey: 'subscribedAt',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Inscrit le" />,
    cell: ({ row }) => {
      const date = new Date(row.original.subscribedAt);
      return (
        <div className="flex flex-col">
          <span className="text-sm">{format(date, 'dd MMM yyyy', { locale: fr })}</span>
          <span className="text-muted-foreground text-xs">
            {format(date, 'HH:mm', { locale: fr })}
          </span>
        </div>
      );
    },
    enableSorting: true,
    size: 130,
  };
}

/**
 * Colonne "Source" – affiche la provenance de l'inscription.
 */
function colSource(): ColumnDef<NewsletterSubscriptionDTO> {
  return {
    accessorKey: 'source',
    header: ({ column }) => <DataTableColumnHeader column={column} title="Source" />,
    cell: ({ row }) => {
      const source = row.original.source;
      if (!source) return <span className="text-muted-foreground text-xs">—</span>;
      return <span className="text-sm capitalize">{source.replace('_', ' ')}</span>;
    },
    enableSorting: false,
    size: 120,
  };
}

/**
 * Colonne "Actions" – désinscrire / réactiver / supprimer.
 */
function colActions(
  actions: NewsletterColumnsOptions['actions'],
): ColumnDef<NewsletterSubscriptionDTO> {
  return {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      const sub = row.original;
      const isActive = sub.isActive;

      const canUnsubscribe = isActive && !!actions?.onUnsubscribe;
      const canReactivate = !isActive && !!actions?.onReactivate;
      const canDelete = !!actions?.onDelete;
      const canView = !!actions?.onView;

      const primaryAction = canUnsubscribe
        ? {
            label: 'Désinscrire',
            icon: UserX,
            callback: actions.onUnsubscribe,
            variant: 'outline' as const,
            className: 'border-amber-300 text-amber-700',
          }
        : canReactivate
          ? {
              label: 'Réactiver',
              icon: UserCheck,
              callback: actions.onReactivate,
              variant: 'outline' as const,
              className: 'border-emerald-300 text-emerald-700',
            }
          : null;

      const secondaryActions = [
        {
          key: 'view',
          label: 'Voir détails',
          icon: Eye,
          condition: canView,
          callback: actions?.onView,
        },
        {
          key: 'delete',
          label: 'Supprimer définitivement',
          icon: Trash2,
          condition: canDelete,
          callback: actions?.onDelete,
          className: 'text-destructive',
        },
      ].filter((a) => a.condition);

      return (
        <div className="flex items-center gap-1">
          {primaryAction && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant={primaryAction.variant}
                    className={cn('gap-1.5 text-xs', primaryAction.className)}
                    onClick={() => primaryAction.callback?.(sub)}
                  >
                    <primaryAction.icon className="h-3.5 w-3.5" />
                    {primaryAction.label}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{primaryAction.label}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          {secondaryActions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  <MoreHorizontal className="h-3.5 w-3.5" />
                  <span className="sr-only">Plus d'actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {secondaryActions.map((action) => (
                  <DropdownMenuItem
                    key={action.key}
                    className={cn('gap-2 text-xs', action.className)}
                    onClick={() => action.callback?.(sub)}
                  >
                    <action.icon className="h-3.5 w-3.5" />
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      );
    },
    enableSorting: false,
    enableHiding: false,
    size: 100,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Fonction principale
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Génère la liste complète des colonnes pour le tableau des abonnés newsletter.
 *
 * @param options – Options de configuration
 * @returns Tableau de `ColumnDef<NewsletterSubscriptionDTO>`
 */
export function getNewsletterColumns(
  options: NewsletterColumnsOptions = {},
): ColumnDef<NewsletterSubscriptionDTO>[] {
  const { columnConfig = {}, actions } = options;

  const defaults = {
    showEmail: true,
    showStatus: true,
    showSubscribedAt: true,
    showSource: true,
    showActions: true,
  };

  const cfg = { ...defaults, ...columnConfig };
  const cols: ColumnDef<NewsletterSubscriptionDTO>[] = [];

  if (cfg.showEmail) cols.push(colEmail());
  if (cfg.showStatus) cols.push(colStatus());
  if (cfg.showSubscribedAt) cols.push(colSubscribedAt());
  if (cfg.showSource) cols.push(colSource());
  if (cfg.showActions && actions) cols.push(colActions(actions));

  return cols;
}
