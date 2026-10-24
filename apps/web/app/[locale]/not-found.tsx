/**
 * Rôle : 404 localisée — rendue quand une page dans `[locale]` appelle
 * `notFound()`. Pour les URLs invalides, c'est `global-not-found.tsx`.
 *
 * Dépend de :
 *   - `@hugeicons/react`, `@hugeicons/core-free-icons`
 *   - `@/i18n/navigation` (Link localisé)
 */

import { HugeiconsIcon } from '@hugeicons/react';
import { FileNotFoundIcon, Home01Icon } from '@hugeicons/core-free-icons';

import { Link } from '@/i18n/navigation';

export default function LocaleNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-24 text-center">
      <div className="border-border bg-muted/40 flex h-14 w-14 items-center justify-center border">
        <HugeiconsIcon
          icon={FileNotFoundIcon}
          className="text-muted-foreground h-7 w-7"
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </div>

      <div className="space-y-2">
        <p className="text-primary font-mono text-5xl font-bold tabular-nums">404</p>
        <h1 className="text-xl font-semibold">Page introuvable</h1>
        <p className="text-muted-foreground text-sm">
          Cette page n&apos;existe pas ou a été déplacée.
        </p>
      </div>

      <Link
        href="/"
        className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium"
      >
        <HugeiconsIcon icon={Home01Icon} className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}
