/**
 * Rôle : **Shell principal de l'app** — wrapper qui assemble
 * `<CommandMenu>` (provider Cmd+K) → `<SidebarProvider>` →
 * `<AppSidebar>` + `<SidebarInset>` (contenant `<AppHeader>` +
 * `<main>` + `<AppFooter>`).
 *
 * **Structure** :
 *
 *   ```
 *   <CommandMenu>                        (Cmd+K global)
 *     <SidebarProvider>
 *       <AppSidebar variant="inset" />
 *       <SidebarInset>
 *         <AppHeader />                  (sticky top-0 z-30)
 *         <main className="flex flex-1 flex-col">
 *           {children}
 *         </main>
 *         <AppFooter />
 *       </SidebarInset>
 *     </SidebarProvider>
 *   </CommandMenu>
 *   ```
 *
 * ⚠️ **`<CommandMenu>` à l'extérieur de `<SidebarProvider>`** — le
 *    provider du command menu n'a pas besoin du contexte sidebar. Le
 *    placer à l'extérieur évite toute interférence (le dialog est
 *    portaled hors du tree de toute façon). Si on le mettait à
 *    l'intérieur, aucun bug — juste un nesting inutile.
 *
 * ⚠️ **`<SidebarProvider>` OBLIGATOIRE** — sans lui :
 *    - `<SidebarTrigger />` (dans `AppHeader`) throw ;
 *    - Le Sheet mobile ne fonctionne pas ;
 *    - Le state `collapsed` est perdu.
 *
 * ⚠️ **`variant="inset"` de la sidebar** — sidebar flottante avec
 *    coins arrondis. Le `<SidebarProvider>` gère automatiquement :
 *    desktop fixe, mobile en Sheet overlay.
 *
 * ⚠️ **`min-h-svh` via flex-1** — `<main className="flex flex-1">`
 *    pousse le footer en bas. `SidebarInset` a déjà `flex flex-col`,
 *    donc la chaîne fonctionne sans `min-h-screen` manuel.
 *
 * ⚠️ **Pas de `<PageContainer>` ici** — chaque page décide de son
 *    padding. Sinon double padding.
 *
 * ⚠️ **`children` — RSC safe** — le shell est client (SidebarProvider,
 *    CommandMenu, useState), mais `children` peut être un Server
 *    Component (Next.js gère). Les pages restent Server Components.
 *
 * ⚠️ **`CommandMenu` — wrapper extérieur** — le shell DOIT inclure
 *    `<CommandMenu>` sinon `<CommandMenuTrigger>` dans le header
 *    throw. Découplage : si un sous-layout veut sa propre palette,
 *    il peut omettre `CommandMenu` et wrapper différemment.
 *
 * ⚠️ **Personnalisation** — flags `showHeader`, `showFooter`,
 *    `showCommandMenu`. Masquer `CommandMenu` = pas de Cmd+K
 *    (pour les pages "focus" qui ne veulent pas de palette).
 *
 * Dépend de :
 *   - `@workspace/ui/components/sidebar` (`SidebarProvider`,
 *     `SidebarInset`)
 *   - `@/components/layout/app-sidebar` (`AppSidebar`)
 *   - `@/components/layout/app-header` (`AppHeader`)
 *   - `@/components/layout/app-footer` (`AppFooter`)
 *   - `@/components/layout/command-menu` (`CommandMenu`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/layout.tsx` — `<AppShell>{children}</AppShell>`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, sessions — contexte sidebar)
 */

'use client';

import type { ReactNode } from 'react';

import { SidebarInset, SidebarProvider } from '@workspace/ui/components/sidebar';
import { cn } from '@workspace/ui/lib/utils';

import { AppFooter } from '@/components/layout/app-footer';
import { AppHeader } from '@/components/layout/app-header';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { CommandMenu } from '@/components/layout/command-menu';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<AppShell>`.
 */
export interface AppShellProps {
  /**
   * Contenu principal (pages). **Ne PAS wrapper dans un
   * `<PageContainer>`** — chaque page décide de son padding.
   */
  children: ReactNode;

  /**
   * Afficher le header (défaut `true`).
   */
  showHeader?: boolean;

  /**
   * Afficher le footer (défaut `true`).
   */
  showFooter?: boolean;

  /**
   * Afficher la palette Cmd+K (défaut `true`). Passer `false` pour
   * les pages "focus" (éditeur plein écran, wizard) qui ne veulent
   * pas de palette.
   *
   * ⚠️ Si `false`, `<AppHeader showCommandMenu>` doit aussi être
   *    `false` (sinon le trigger throw). Le shell propage
   *    automatiquement.
   */
  showCommandMenu?: boolean;

  /**
   * Variante du header (défaut `'default'`).
   */
  headerVariant?: 'default' | 'compact';

  /**
   * Classe CSS additionnelle sur `<main>`.
   */
  mainClassName?: string;

  /**
   * Classe CSS additionnelle sur `<SidebarProvider>`.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Shell principal — command menu + sidebar + header + main + footer.
 *
 * @example Layout authentifié standard
 *   ```tsx
 *   export default function AppLayout({ children }) {
 *     return <AppShell>{children}</AppShell>;
 *   }
 *   ```
 *
 * @example Page "focus" (sans header, sans footer, sans palette)
 *   ```tsx
 *   <AppShell
 *     showHeader={false}
 *     showFooter={false}
 *     showCommandMenu={false}
 *   >
 *     <EditorPage />
 *   </AppShell>
 *   ```
 */
export function AppShell({
  children,
  showHeader = true,
  showFooter = true,
  showCommandMenu = true,
  headerVariant = 'default',
  mainClassName,
  className,
}: AppShellProps) {
  // ── Le contenu du shell (sidebar + inset) ─────────────────────────
  const shell = (
    <SidebarProvider className={cn(className)}>
      <AppSidebar variant="inset" collapsible="icon" />

      <SidebarInset>
        {showHeader && <AppHeader variant={headerVariant} showCommandMenu={showCommandMenu} />}

        <main className={cn('flex flex-1 flex-col', mainClassName)}>{children}</main>

        {showFooter && <AppFooter />}
      </SidebarInset>
    </SidebarProvider>
  );

  // ── Sans palette : rendu direct ──────────────────────────────────
  if (!showCommandMenu) {
    return shell;
  }

  // ── Avec palette : wrapper ───────────────────────────────────────
  return <CommandMenu>{shell}</CommandMenu>;
}

AppShell.displayName = 'AppShell';
