'use client';

/**
 * Rôle : Error boundary locale — catch les erreurs de rendu dans les
 * enfants de `[locale]`.
 *
 * Dépend de :
 *   - `@hugeicons/react`, `@hugeicons/core-free-icons`
 *   - `@/i18n/navigation` (Link localisé)
 *
 * À respecter :
 *   - `'use client'` OBLIGATOIRE.
 *   - **Bug corrigé** : l'ancien code loggait `error.message` (violation
 *     PII documentée). En prod → uniquement `error.digest`. En dev →
 *     erreur complète pour le debug.
 *   - **Dev** : affiche `error.message` + `error.digest` dans un
 *     `<details>` repliable. **Prod** : message générique uniquement.
 *   - A11y : `role="alert"` sur le titre, icônes `aria-hidden`.
 */

import { useEffect } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Alert02Icon, Home01Icon, RefreshIcon } from '@hugeicons/core-free-icons';

import { Link } from '@/i18n/navigation';

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isDev = process.env.NODE_ENV !== 'production';

  useEffect(() => {
    // En dev : erreur complète. En prod : uniquement le digest (PII).
    if (isDev) {
      console.error('[guc:ui] locale error:', error);
    } else {
      console.error('[guc:ui] locale error digest=', error.digest);
    }
  }, [error, isDev]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-24 text-center">
      <div className="border-destructive/20 bg-destructive/5 flex h-14 w-14 items-center justify-center border">
        <HugeiconsIcon
          icon={Alert02Icon}
          className="text-destructive h-7 w-7"
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </div>

      <div className="space-y-2">
        <h1 className="text-xl font-semibold" role="alert">
          Une erreur inattendue est survenue
        </h1>
        <p className="text-muted-foreground text-sm">
          {isDev
            ? "L'erreur ci-dessous est affichée uniquement en mode développement."
            : "L'incident a été enregistré. Réessayez ou contactez le support si le problème persiste."}
        </p>
      </div>

      {isDev && (
        <details className="border-border bg-muted/40 w-full border p-3 text-left">
          <summary className="text-muted-foreground hover:text-foreground cursor-pointer text-xs font-medium">
            Détails techniques (dev only)
          </summary>
          <div className="mt-2 space-y-2">
            <pre className="text-destructive overflow-x-auto whitespace-pre-wrap font-mono text-xs">
              {error.message}
            </pre>
            {error.digest && (
              <code className="text-muted-foreground block font-mono text-[11px]">
                digest: {error.digest}
              </code>
            )}
          </div>
        </details>
      )}

      <div className="flex w-full flex-col gap-2 sm:flex-row">
        <button
          onClick={reset}
          className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex flex-1 items-center justify-center gap-2 px-4 py-2 text-sm font-medium"
        >
          <HugeiconsIcon
            icon={RefreshIcon}
            className="h-4 w-4"
            strokeWidth={2}
            aria-hidden="true"
          />
          Réessayer
        </button>
        <Link
          href="/"
          className="border-border hover:bg-accent inline-flex flex-1 items-center justify-center gap-2 border px-4 py-2 text-sm font-medium"
        >
          <HugeiconsIcon icon={Home01Icon} className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Accueil
        </Link>
      </div>
    </div>
  );
}
