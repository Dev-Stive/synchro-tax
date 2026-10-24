/**
 * Rôle : Skeleton global du groupe [locale]. Affiché pendant le chargement des Server Components. Forme approximative du dashboard.
 *
 * À implémenter :
 *   - export default function LocaleLoading()
 *
 * À respecter :
 *   - Server Component — pas de state, pas de 'use client'.
 *   - Utilise animate-pulse Tailwind + aria-busy=true.
 */
/** Skeleton global — affiché pendant le chargement des Server Components. */
export default function LocaleLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-8" aria-busy="true">
      <div className="h-8 w-1/3 animate-pulse rounded bg-neutral-200" />
      <div className="h-4 w-full animate-pulse rounded bg-neutral-100" />
      <div className="h-64 w-full animate-pulse rounded bg-neutral-100" />
    </div>
  );
}
