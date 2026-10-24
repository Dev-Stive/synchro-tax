'use client';

/**
 * Rôle : État d'erreur — titre + description + bouton Réessayer.
 *
 * À implémenter :
 *   - export function ErrorState({ title, description, onRetry, action })
 */
import type { ReactNode } from 'react';

/** État d'erreur — message + bouton réessayer. */
export function ErrorState({
  title = 'Une erreur est survenue',
  description,
  onRetry,
  action,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h2 className="text-lg font-semibold text-red-700 dark:text-red-400">{title}</h2>
      {description && <p className="text-muted-foreground text-sm">{description}</p>}
      {onRetry && (
        <button
          onClick={onRetry}
          className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm"
        >
          Réessayer
        </button>
      )}
      {action}
    </div>
  );
}
