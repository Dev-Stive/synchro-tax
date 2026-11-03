'use client';

/**
 * Error boundary — squelette généré par scaffold-missing-pages.sh.
 * Remplacer par `<ErrorState>` de `@/components/common/error-state`.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="p-6">
      <h2 className="text-xl font-semibold">Erreur</h2>
      <pre className="text-muted-foreground mt-2 text-xs">{error.message}</pre>
      <button
        type="button"
        onClick={reset}
        className="bg-primary text-primary-foreground mt-4 rounded px-4 py-2"
      >
        Réessayer
      </button>
    </div>
  );
}
