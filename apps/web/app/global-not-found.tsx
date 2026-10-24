/**
 * Rôle : 404 globale — rendue pour TOUTE URL non matchée (`/fr/xyz`,
 * `/en/foo`, `/wrong`). Remplace le 404 hardcodé de Next.js.
 *
 * À respecter :
 *   - ⚠️ DOIT rendre ses propres `<html>` et `<body>`.
 *   - ⚠️ DOIT importer `@workspace/ui/globals.css` (le layout localisé
 *     ne s'exécute pas ici).
 *   - `<a>` (pas `<Link>`) — aucune locale garantie.
 */

import '@workspace/ui/globals.css';

import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, FileNotFoundIcon, Home01Icon } from '@hugeicons/core-free-icons';

export const metadata = {
  title: 'Page introuvable — GUC',
  description: "La page demandée n'existe pas ou a été déplacée.",
};

export default function GlobalNotFound() {
  return (
    <html lang="fr" dir="ltr">
      <body className="antialiased">
        <div className="bg-background flex min-h-screen items-center justify-center p-4">
          <div className="w-full max-w-md text-center">
            <div className="border-border bg-muted/40 mx-auto flex h-14 w-14 items-center justify-center border">
              <HugeiconsIcon
                icon={FileNotFoundIcon}
                className="text-muted-foreground h-7 w-7"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </div>

            <p className="text-primary mt-6 font-mono text-6xl font-bold tabular-nums">404</p>
            <h1 className="mt-4 text-xl font-semibold">Page introuvable</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              La page demandée n&apos;existe pas ou a été déplacée.
            </p>

            <div className="mt-6 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
              <a
                href="/fr"
                className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium"
              >
                <HugeiconsIcon
                  icon={Home01Icon}
                  className="h-4 w-4"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                Accueil
              </a>
              <a
                href="javascript:history.back()"
                className="border-border hover:bg-accent inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-medium"
              >
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  className="h-4 w-4"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                Retour
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
