'use client';

/**
 * Rôle : Coquille de l'app authentifiée : AppHeader sticky (h-16), AppSidebar (248px, cachée < lg), main avec scroll. Skip-link 'Aller au contenu principal'.
 *
 * Dépend de :
 *   - apps/web/components/layout/app-sidebar.tsx
 *   - apps/web/components/layout/app-header.tsx
 *
 * À implémenter :
 *   - export function AppShell({ children })
 *
 * À respecter :
 *   - Structure : <AppHeader><div class=flex><Sidebar/><main/></div>.
 *   - Sidebar hidden < lg.
 *   - Skip-link accessible : focus:not-sr-only focus:absolute.
 */
import type { ReactNode } from 'react';

import { AppHeader } from './app-header';
import { AppSidebar } from './app-sidebar';

/**
 * Coquille de l'app authentifiée : skip-link + header sticky + sidebar + main.
 * Sidebar cachée < lg. Header toujours visible.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background text-foreground min-h-screen">
      <a
        href="#main-content"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:px-4 focus:py-2"
      >
        Aller au contenu principal
      </a>
      <AppHeader />
      <div className="flex">
        <aside className="border-border hidden w-[248px] shrink-0 border-r lg:block">
          <AppSidebar />
        </aside>
        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
