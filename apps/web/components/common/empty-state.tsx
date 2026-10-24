/**
 * Rôle : État vide — titre + description + action.
 *
 * À implémenter :
 *   - export function EmptyState({ title, description, action })
 */
import type { ReactNode } from 'react';

/** État vide — message + action optionnelle. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="text-muted-foreground text-sm">{description}</p>}
      {action}
    </div>
  );
}
