'use client';

/**
 * Rôle : Navigation principale, filtrée par permissions effectives. Chaque entrée (Tableau de bord, Comptabilité, Facturation, Fiscalité, Organisation, Paramètres) est masquée si la permission requise est absente. Entrée courante marquée aria-current=page.
 *
 * Dépend de :
 *   - apps/web/lib/auth/session.ts
 *
 * À implémenter :
 *   - export function AppSidebar()
 *
 * À respecter :
 *   - 'use client' (usePathname).
 *   - Permission filtrée côté serveur dans le layout parent (pas ici).
 *   - Icônes Lucide (LayoutDashboard, Receipt, FileText, Wallet, Building2, Settings).
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, FileText, LayoutDashboard, Receipt, Settings, Wallet } from 'lucide-react';

import { cn } from '@workspace/ui/lib/utils';

/** Items de navigation principale (filtrés côté serveur par permissions). */
const ITEMS = [
  { href: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: 'accounting', label: 'Comptabilité', icon: Receipt },
  { href: 'invoicing', label: 'Facturation', icon: FileText },
  { href: 'tax', label: 'Fiscalité', icon: Wallet },
  { href: 'organizations', label: 'Organisation', icon: Building2 },
  { href: 'settings', label: 'Paramètres', icon: Settings },
] as const;

/**
 * Navigation principale, filtrée par permissions effectives.
 * Entrée courante marquée aria-current="page".
 */
export function AppSidebar() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-1 p-3">
      {ITEMS.map((item) => {
        const active = pathname.includes(`/${item.href}`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={`./${item.href}`}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
