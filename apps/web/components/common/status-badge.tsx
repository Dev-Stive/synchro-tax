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
    info: 'bg-info-container text-info',
    success: 'bg-success-container text-success',
    warning: 'bg-warning-container text-warning',
    danger: 'bg-error-container text-error',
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
