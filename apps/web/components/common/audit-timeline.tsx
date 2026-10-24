/**
 * Rôle : Frise des événements d'audit (audit_events, declaration_events).
 *
 * Dépend de :
 *   - apps/web/lib/format/date.ts
 *   - apps/web/components/common/status-badge.tsx
 *
 * Ressources DB touchées : audit_events, declaration_events
 *
 * À implémenter :
 *   - export function AuditTimeline({ events })
 *
 * Migrations d'origine : 0007_tax_declarations, 0009_platform
 */
import { formatRelative } from '@/lib/format/date';
import { StatusBadge } from '@/components/common/status-badge';

export interface AuditEvent {
  id: string;
  action: string;
  occurred_at: string;
  actor?: { full_name?: string } | null;
  outcome?: string;
}

/** Frise des événements d'audit (audit_events / declaration_events). */
export function AuditTimeline({ events }: { events: AuditEvent[] }) {
  if (!events.length) return <p className="text-muted-foreground text-sm">Aucun événement.</p>;
  return (
    <ol className="border-border space-y-3 border-l pl-4">
      {events.map((e) => (
        <li key={e.id} className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{e.action}</span>
            {e.outcome && <StatusBadge status={e.outcome} />}
          </div>
          <p className="text-muted-foreground text-xs">
            {e.actor?.full_name ?? 'Système'} · {formatRelative(e.occurred_at)}
          </p>
        </li>
      ))}
    </ol>
  );
}
