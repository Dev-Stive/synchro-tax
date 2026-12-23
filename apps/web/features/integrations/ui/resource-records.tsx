'use client';

import { useState } from 'react';

/**
 * Présentation commune des lignes et champs de détail des ressources
 * d’intégration. Les pages restent propres à chaque feature et chargent
 * leurs données avec le hook correspondant.
 *
 * @module features/integrations/ui/resource-records
 */
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import { Link } from '@/i18n/navigation';
import { Button } from '@workspace/ui/components/button';

/** Curseur et navigation arrière pour les listes paginées par l’API. */
export function useIntegrationCursor() {
  const [cursor, setCursor] = useState<string | undefined>();
  const [history, setHistory] = useState<Array<string | undefined>>([]);

  return {
    cursor,
    limit: 25,
    hasPrevious: history.length > 0,
    next(nextCursor: string | null) {
      if (!nextCursor) return;
      setHistory((previous) => [...previous, cursor]);
      setCursor(nextCursor);
    },
    previous() {
      if (history.length === 0) return;
      setCursor(history[history.length - 1]);
      setHistory((previous) => previous.slice(0, -1));
    },
  };
}

/** Props d’une collection paginée de DTO d’intégration. */
export interface IntegrationRecordCollectionProps<T extends object> {
  /** Éléments renvoyés par la page courante de l’API. */
  items: readonly T[];
  /** Curseur de continuation renvoyé par l’API. */
  nextCursor: string | null;
  /** Indique si une page précédente est disponible localement. */
  hasPrevious: boolean;
  /** Charge la page suivante, si le curseur existe. */
  onNext: (cursor: string | null) => void;
  /** Revient à la page précédente. */
  onPrevious: () => void;
  /** Construit l’URL détail avec les identifiants parents requis. */
  getHref: (item: T) => string;
  /** Message affiché lorsque l’API retourne une liste vide. */
  emptyMessage: string;
  /** État de chargement de la requête. */
  isPending: boolean;
  /** Erreur de la requête, le cas échéant. */
  error: Error | null;
  /** Relance la requête après une erreur. */
  onRetry: () => void;
}

/**
 * Affiche une liste de ressources avec liens vers leurs pages de détail.
 *
 * @param props Données, état de requête, liens et curseurs.
 * @returns Une liste, un état vide, de chargement ou d’erreur.
 */
export function IntegrationRecordCollection<T extends object>({
  items,
  nextCursor,
  hasPrevious,
  onNext,
  onPrevious,
  getHref,
  emptyMessage,
  isPending,
  error,
  onRetry,
}: IntegrationRecordCollectionProps<T>) {
  if (isPending) {
    return <LoadingState variant="inline" label="Chargement des intégrations…" />;
  }

  if (error) {
    return <ErrorState error={error} onRetry={onRetry} isPending={isPending} />;
  }

  return (
    <section className="space-y-4" aria-live="polite">
      {items.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
          {emptyMessage}
        </p>
      ) : (
        <ul className="grid gap-3">
          {items.map((item, index) => (
            <li key={recordIdentity(item, index)}>
              <Link
                href={getHref(item)}
                className="bg-card hover:border-primary/50 focus-visible:ring-ring block rounded-xl border p-4 transition-colors focus-visible:outline-none focus-visible:ring-2"
              >
                <h2 className="font-semibold">{recordTitle(item)}</h2>
                <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {recordSummary(item).map(({ label, value }) => (
                    <span key={label}>
                      <span className="font-medium">{label}:</span> {value}
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <nav className="flex items-center justify-between" aria-label="Pagination">
        <Button type="button" variant="outline" disabled={!hasPrevious} onClick={onPrevious}>
          Précédent
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!nextCursor || isPending}
          onClick={() => onNext(nextCursor)}
        >
          Suivant
        </Button>
      </nav>
    </section>
  );
}

/** Props d’une fiche DTO utilisée uniquement par une page de détail dédiée. */
export interface IntegrationRecordDetailsProps<T extends object> {
  /** DTO renvoyé par l’endpoint de détail. */
  value: T | undefined;
  /** État de chargement de la requête. */
  isPending: boolean;
  /** Erreur de la requête, le cas échéant. */
  error: Error | null;
  /** Relance la requête après une erreur. */
  onRetry: () => void;
}

/**
 * Affiche les champs publics d’un DTO de détail sans transformer les données.
 *
 * @param props Résultat et état de la requête de détail.
 * @returns Une grille de champs, un état de chargement ou une erreur.
 */
export function IntegrationRecordDetails<T extends object>({
  value,
  isPending,
  error,
  onRetry,
}: IntegrationRecordDetailsProps<T>) {
  if (isPending) {
    return <LoadingState variant="inline" label="Chargement de la ressource…" />;
  }

  if (error) {
    return <ErrorState error={error} onRetry={onRetry} isPending={isPending} />;
  }

  if (!value) {
    return (
      <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
        Ressource introuvable.
      </p>
    );
  }

  return (
    <dl className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
      {Object.entries(value).map(([key, fieldValue]) => (
        <div key={key} className="min-w-0">
          <dt className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
            {formatFieldLabel(key)}
          </dt>
          <dd className="mt-1 break-words text-sm">{formatFieldValue(fieldValue)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** État léger utilisé dans les conventions `loading.tsx` des routes. */
export function IntegrationPageLoading() {
  return <LoadingState variant="full-page" />;
}

function recordIdentity(value: object, index: number): string {
  const id = Object.entries(value).find(([key]) => key === 'id')?.[1];
  return typeof id === 'string' || typeof id === 'number' ? String(id) : String(index);
}

function recordTitle(value: object): string {
  const preferredKeys = [
    'name',
    'label',
    'planName',
    'providerName',
    'code',
    'capabilityCode',
    'eventType',
    'operation',
    'id',
  ];
  const entries = Object.entries(value);
  const title = preferredKeys
    .map((key) => entries.find(([entryKey]) => entryKey === key)?.[1])
    .find(
      (entry): entry is string | number => typeof entry === 'string' || typeof entry === 'number',
    );

  return title === undefined ? 'Ressource d’intégration' : String(title);
}

function recordSummary(value: object): Array<{ label: string; value: string }> {
  const preferredKeys = [
    'status',
    'routeScope',
    'environment',
    'kind',
    'state',
    'processingStatus',
    'billingInterval',
    'isEnabled',
    'isActive',
    'createdAt',
  ];
  const entries = Object.entries(value);

  return preferredKeys
    .map((key) => {
      const field = entries.find(([entryKey]) => entryKey === key);
      if (!field) return undefined;
      return { label: formatFieldLabel(key), value: formatFieldValue(field[1]) };
    })
    .filter((entry): entry is { label: string; value: string } => entry !== undefined)
    .slice(0, 4);
}

function formatFieldLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (first) => first.toLocaleUpperCase('fr'));
}

function formatFieldValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    return value.map((entry) => formatFieldValue(entry)).join(', ') || '—';
  }
  return JSON.stringify(value);
}
