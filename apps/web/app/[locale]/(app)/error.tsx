'use client';

/**
 * Rôle : Error boundary du groupe (app) — Client Component obligatoire.
 *
 * À implémenter :
 *   - export default function AppError({ error, reset })
 */
import { useEffect } from 'react';
import Link from 'next/link';

/**
 * Error boundary locale — Next.js 16 impose 'use client'.
 * Affiche un message compréhensible + bouton Réessayer + lien Accueil.
 * Log uniquement le digest (jamais le message — PII).
 */
export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[guc:ui] locale error digest=', error.digest);
  }, [error.digest]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center">
      <h1 className="text-xl font-semibold">Une erreur inattendue est survenue</h1>
      <p className="text-muted-foreground text-sm">L'incident a été enregistré.</p>
      <div className="flex gap-2">
        <button
          onClick={reset}
          className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm"
        >
          Réessayer
        </button>
        <Link href="/fr" className="rounded-md border px-4 py-2 text-sm">
          Accueil
        </Link>
      </div>
    </div>
  );
}
