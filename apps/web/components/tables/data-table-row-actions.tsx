'use client';

/**
 * @module tables/data-table-row-actions
 * @description Menu d'actions standards et personnalisées pour une ligne, avec sous-menus.
 */

import type { ReactNode } from 'react';
import {
  Copy01Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  PencilEdit01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { Button } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@workspace/ui/components/tooltip';
import { cn } from '@workspace/ui/lib/utils';
import type { DataTableRowActionsProps, CustomRowAction } from './types';

/**
 * Rend une action simple ou un sous-menu et transmet la ligne au callback choisi.
 */
function renderAction<TData>(action: CustomRowAction<TData>, row: TData): ReactNode {
  if (action.submenu?.length) {
    return (
      <DropdownMenuSub key={action.label}>
        <DropdownMenuSubTrigger
          className={cn('min-h-10 gap-2.5 px-3 py-2 text-sm', action.className)}
        >
          {action.icon && <span className="flex items-center">{action.icon}</span>}
          {action.label}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="w-64 min-w-64 p-1">
          {action.submenu.map((sub) => (
            <DropdownMenuItem
              key={sub.label}
              className={cn(
                'min-h-10 gap-2.5 whitespace-normal px-3 py-2 text-sm leading-5',
                sub.className,
              )}
              disabled={sub.disabled}
              onClick={(event) => {
                event.stopPropagation();
                sub.onClick?.(row);
              }}
            >
              {sub.icon && <span className="flex items-center">{sub.icon}</span>}
              {sub.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  return (
    <DropdownMenuItem
      key={action.label}
      className={cn(
        'min-h-10 gap-2.5 whitespace-normal px-3 py-2 text-sm leading-5',
        action.className,
      )}
      disabled={action.disabled}
      onClick={(event) => {
        event.stopPropagation();
        action.onClick?.(row);
      }}
    >
      {action.icon && <span className="flex items-center">{action.icon}</span>}
      {action.label}
    </DropdownMenuItem>
  );
}

/**
 * Rend les actions configurées pour une ligne. Les actions d'édition,
 * duplication et suppression reçoivent leurs libellés et icônes par défaut;
 * les actions personnalisées peuvent inclure des sous-menus.
 *
 * @template TData Type des objets de ligne.
 * @param props Données de la ligne et configuration de ses actions.
 * @returns Le menu contextuel de la ligne.
 */
export function DataTableRowActions<TData>({ row, actions }: DataTableRowActionsProps<TData>) {
  const t = useTranslations('tables');
  const { onEdit, canEdit, onDelete, canDelete, onDuplicate, customActions = [] } = actions ?? {};
  const mainActions: CustomRowAction<TData>[] = [];

  if (onEdit && (canEdit?.(row) ?? true)) {
    mainActions.push({
      label: t('edit'),
      icon: <HugeiconsIcon icon={PencilEdit01Icon} className="size-4" aria-hidden />,
      onClick: onEdit,
    });
  }
  if (onDuplicate) {
    mainActions.push({
      label: t('duplicate'),
      icon: <HugeiconsIcon icon={Copy01Icon} className="size-4" aria-hidden />,
      onClick: onDuplicate,
    });
  }
  mainActions.push(...customActions);

  const deleteAction: CustomRowAction<TData> | undefined =
    onDelete && (canDelete?.(row) ?? true)
      ? {
          label: t('delete'),
          icon: <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden />,
          className: 'text-destructive',
          onClick: onDelete,
        }
      : undefined;
  const allActions = deleteAction ? [...mainActions, deleteAction] : mainActions;
  const inlineActions = allActions
    .slice(0, 3)
    .filter((action) => action.icon && !action.submenu?.length);
  const inlineActionSet = new Set(inlineActions);
  const overflowActions = allActions.filter((action) => !inlineActionSet.has(action));
  const trigger = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-8"
      aria-label={t('rowActions')}
      onClick={(event) => event.stopPropagation()}
    >
      <HugeiconsIcon icon={MoreHorizontalIcon} className="size-4" aria-hidden />
    </Button>
  );

  return (
    <div className="flex items-center justify-end gap-1">
      {inlineActions.map((action) => (
        <TooltipProvider key={action.label}>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn('size-8', action.className)}
                  aria-label={action.label}
                  disabled={action.disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    action.onClick?.(row);
                  }}
                >
                  {action.icon}
                </Button>
              }
            />
            <TooltipContent>{action.label}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ))}
      {overflowActions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger render={trigger} />
          <DropdownMenuContent align="end" className="w-64 min-w-64 p-1">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t('rowActions')}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {overflowActions.map((action) => renderAction(action, row))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
