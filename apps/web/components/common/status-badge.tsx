/**
 * Rôle : Badge de statut — ton + libellé (jamais couleur seule).
 *
 * Dépend de :
 *   - apps/web/lib/state/status-tones.ts
 *
 * À implémenter :
 *   - export function StatusBadge({ status })
 *
 * À respecter :
 *   - Dépend de status-tones.ts.
 *   - A11y : jamais couleur seule.
 */
import { STATUS_TONES, type StatusTone } from '@/lib/state/status-tones';
import { cn } from '@workspace/ui/lib/utils';

/** Badge de statut — ton + libellé + icône (jamais couleur seule). */
export function StatusBadge({ status }: { status: string }) {
  const { tone, label } = STATUS_TONES[status] ?? { tone: 'neutral' as StatusTone, label: status };
  const classes: Record<StatusTone, string> = {
    neutral: 'bg-muted text-muted-foreground',
    info: 'bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-100',
    success: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100',
    warning: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100',
    danger: 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        classes[tone],
      )}
    >
      {label}
    </span>
  );
}
