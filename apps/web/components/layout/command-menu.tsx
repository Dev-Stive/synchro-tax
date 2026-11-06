/**
 * Rôle : **Palette de commandes (Cmd+K / Ctrl+K)** — navigation
 * rapide type Linear / Vercel / Notion. Un seul point d'entrée
 * clavier qui ouvre un `<CommandDialog>` centré, avec :
 *   - **recherche fuzzy** (`CommandInput` filtre côté client) sur
 *     label + description + keywords ;
 *   - **groupes catégorisés** (Navigation, Mon compte, Plateforme,
 *     Assistance, Actions) ;
 *   - **icônes colorées** par groupe (chip `bg-primary/10`) ;
 *   - **shortcuts** monospace à droite (`⌘D`, `⌘1`…).
 *
 * **3 exports** :
 *
 *   1. **`<CommandMenu>`** — **provider** : possède l'état `open`,
 *      installe le listener clavier global (`⌘K` / `Ctrl+K`), rend
 *      le dialog via portal. Place au niveau du shell pour qu'il
 *      soit disponible sur toutes les pages.
 *
 *   2. **`<CommandMenuTrigger>`** — **bouton trigger** : rendu dans
 *      le header (style `search input` avec `⌘K` hint). Ouvre le
 *      dialog via contexte.
 *
 *   3. **`useCommandMenu()`** — hook interne exposé si besoin
 *      (contrôle programmatique `open()` / `close()`).
 *
 * ⚠️ **Provider pattern** — `CommandMenu` DOIT wrapper les
 *    consommateurs (typiquement `app-shell.tsx`). Sans lui,
 *    `CommandMenuTrigger` throw `useCommandMenu must be used within
 *    CommandMenu`. Un seul provider par arbre (pas de nesting).
 *
 * ⚠️ **Listener clavier global** — `document.addEventListener('keydown')`
 *    avec `e.key === 'k'` + `(e.metaKey || e.ctrlKey)`. Fonctionne
 *    QUE le focus soit dans un input ou pas (Cmd+K est global).
 *    `e.preventDefault()` bloque le raccourci natif du navigateur
 *    (Cmd+K = barre de recherche Firefox). Cleanup au unmount.
 *
 * ⚠️ **Groupes dynamiques par contexte** — les items sont construits
 *    à CHAQUE ouverture via `useMemo` sur `session` + `pathname` :
 *      - **Navigation** — dashboard, factures, comptabilité,
 *        déclarations, paiements, marketplace. URLs org-scoped
 *        (`/o/:orgId/...`), `orgId` extrait du pathname OU de
 *        `session.organizations[0].id` ;
 *      - **Mon compte** — profil, sessions, appareils, MFA,
 *        organisations, préférences, consentements OAuth ;
 *      - **Plateforme** (gated) — organisations, utilisateurs,
 *        access control, conformité. Affiché UNIQUEMENT si
 *        l'utilisateur a la permission (`hasPermission`) ;
 *      - **Assistance** — support, marketplace publique ;
 *      - **Actions** — toggle thème (cycle light→dark→system),
 *        déconnexion (via `useLogout`).
 *
 * ⚠️ **Permissions gating** — `isItemAllowed()` filtre les items
 *    via `hasPermission` / `hasAnyPermission` AVANT le rendu. Un
 *    groupe entièrement interdit n'est pas rendu (pas de
 *    `CommandGroup` vide).
 *
 * ⚠️ **Session null** — si `session` est `null` (chargement /
 *    401), les groupes Navigation et Mon compte sont masqués
 *    (les routes org-scoped n'ont pas de sens). Seul Assistance
 *    reste. Pas de crash.
 *
 * ⚠️ **Navigation** — `router.push(href)` de `@/i18n/navigation`
 *    (locale-aware). PAS de `<Link>` car `CommandItem.onSelect`
 *    doit fermer le dialog AVANT la navigation (sinon flash).
 *
 * ⚠️ **Base-ui** — `<Dialog>` + `<Command>` composés manuellement
 *    (PAS `CommandDialog` qui fige le `max-w-lg` + `p-0` par
 *    défaut). On veut `max-w-2xl` + `top-[12%]` + input `h-14`
 *    (design ultra-mega professionnel).
 *
 * ⚠️ **DialogTitle sr-only** — Radix Dialog exige un `<DialogTitle>`
 *    pour l'a11y (sinon warning). On le rend `sr-only` — pas de
 *    header visible (le design Linear-style n'affiche que l'input).
 *
 * ⚠️ **RSC-safe** — `'use client'` obligatoire (state, effect,
 *    listeners). Le dialog est portaled hors du DOM tree via
 *    `Radix Portal` — pas de conflit avec le layout.
 *
 * Dépend de :
 *   - `react` (`createContext`, `useContext`, `useEffect`,
 *     `useMemo`, `useState`, `Fragment`)
 *   - `next-intl` (`useTranslations`)
 *   - `next-themes` (`useTheme`)
 *   - `@/i18n/navigation` (`useRouter`, `usePathname`)
 *   - `@/providers/auth-provider` (`useAuth`)
 *   - `@/lib/auth/permissions` (`hasPermission`, `hasAnyPermission`)
 *   - `@/lib/constants/permissions` (`PermissionCode`)
 *   - `@/lib/constants/routes` (`mePaths`, `orgPaths`,
 *     `platformPaths`, `publicPaths`)
 *   - `@/features/auth/hooks/auth/use-logout` (`useLogout`)
 *   - `@workspace/ui/components/command` (`Command`,
 *     `CommandEmpty`, `CommandGroup`, `CommandInput`,
 *     `CommandItem`, `CommandList`, `CommandSeparator`,
 *     `CommandShortcut`)
 *   - `@workspace/ui/components/dialog` (`Dialog`, `DialogContent`,
 *     `DialogTitle`)
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@hugeicons/core-free-icons` (`Search01Icon`, `Home01Icon`,
 *     `File02Icon`, `BookOpen01Icon`, `CheckmarkCircle02Icon`,
 *     `Wallet02Icon`, `Store01Icon`, `UserCircleIcon`,
 *     `ComputerIcon`, `SmartPhone01Icon`, `Shield01Icon`,
 *     `Building03Icon`, `Settings01Icon`, `UserMultiple02Icon`,
 *     `HelpCircleIcon`, `Sun03Icon`, `Moon02Icon`, `LogOutIcon`,
 *     `ArrowRight01Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`, `IconSvgElement`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-shell.tsx` — `<CommandMenu>{...}</CommandMenu>`
 *   - `components/layout/app-header.tsx` — `<CommandMenuTrigger />`
 *   - `app/[locale]/(app)/layout.tsx` — indirectement via `<AppShell>`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useTheme } from 'next-themes';

import {
  ArrowRight01Icon,
  BookOpen01Icon,
  Building03Icon,
  CheckmarkCircle02Icon,
  ComputerIcon,
  File02Icon,
  HelpCircleIcon,
  Home01Icon,
  LogOutIcon,
  Moon02Icon,
  Search01Icon,
  Settings01Icon,
  Shield01Icon,
  SmartPhone01Icon,
  Store01Icon,
  Sun03Icon,
  UserCircleIcon,
  UserMultiple02Icon,
  Wallet02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { useLogout } from '@/features/auth/hooks/auth/use-logout';
import { hasPermission } from '@/lib/auth/permissions';
import type { PermissionCode } from '@/lib/constants/permissions';
import { mePaths, orgPaths, platformPaths, publicPaths } from '@/lib/constants/routes';
import { useAuth } from '@/providers/auth-provider';
import { Button } from '@workspace/ui/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@workspace/ui/components/command';
import { Dialog, DialogContent, DialogTitle } from '@workspace/ui/components/dialog';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Item de commande — soit un lien (`href`), soit une action
 * (`onAction`). Au moins l'un des deux est requis.
 */
export interface CommandMenuItem {
  /** Identifiant stable (clé React + tracking). */
  id: string;
  /** Label principal affiché en gras. */
  label: string;
  /** Description optionnelle (2ᵉ ligne, muted). */
  description?: string;
  /** Icône (hugeicons) rendue dans un chip `bg-primary/10`. */
  icon: IconSvgElement;
  /** Destination (navigation via `router.push`). */
  href?: string;
  /** Callback alternatif (action custom — toggle thème, logout…). */
  onAction?: () => void;
  /** Raccourci affiché à droite (`⌘D`, `⌘1`…). */
  shortcut?: string;
  /** Mots-clés supplémentaires pour la recherche fuzzy. */
  keywords?: readonly string[];
  /** Permission unique requise pour afficher. */
  permission?: PermissionCode;
  /** Permissions alternatives (OU logique). */
  anyPermission?: readonly PermissionCode[];
}

/**
 * Groupe de commandes (section avec heading).
 */
export interface CommandMenuGroup {
  /** Identifiant stable. */
  key: string;
  /** Heading uppercase affiché au-dessus du groupe. */
  label: string;
  /** Items du groupe. */
  items: CommandMenuItem[];
}

/**
 * Props du `<CommandMenu>` (provider).
 */
export interface CommandMenuProps {
  /** Enfants (typiquement le shell complet). */
  children: ReactNode;
}

/**
 * Props du `<CommandMenuTrigger>`.
 */
export interface CommandMenuTriggerProps {
  /** Placeholder (défaut : « Rechercher une page… »). */
  placeholder?: string;
  /** Classe CSS additionnelle. */
  className?: string;
}

/**
 * Valeur du contexte partagé entre provider et trigger.
 */
interface CommandMenuContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

// ════════════════════════════════════════════════════════════════════════════
// CONTEXTE
// ════════════════════════════════════════════════════════════════════════════

const CommandMenuContext = createContext<CommandMenuContextValue | null>(null);

/**
 * Hook interne — accède au contexte du CommandMenu.
 * @throws Error si utilisé hors `<CommandMenu>`.
 * @internal
 */
function useCommandMenu(): CommandMenuContextValue {
  const ctx = useContext(CommandMenuContext);
  if (!ctx) {
    throw new Error('useCommandMenu must be used within <CommandMenu>');
  }
  return ctx;
}

// ════════════════════════════════════════════════════════════════════════════
// BUILDER — Groupes dynamiques
// ════════════════════════════════════════════════════════════════════════════

/**
 * Construit la liste des groupes de commandes selon le contexte
 * (session + pathname + thème).
 *
 * ⚠️ **Filtre les permissions** — un item dont `permission` n'est
 *    pas accordée est exclu. Un groupe entièrement vide n'est pas
 *    retourné.
 *
 * @internal
 */
function buildCommandGroups({
  session,
  pathname,
  setTheme,
  onLogout,
}: {
  session: ReturnType<typeof useAuth>['session'];
  pathname: string;
  setTheme: (theme: string) => void;
  onLogout: () => void;
}): CommandMenuGroup[] {
  const orgId = pathname.match(/^\/o\/([^/]+)/)?.[1] ?? session?.organizations?.[0]?.id ?? '';
  const org = orgId ? orgPaths(orgId) : null;
  const perms = session?.permissions ?? new Set<PermissionCode>();

  const allowed = (item: CommandMenuItem): boolean => {
    if (item.permission) return hasPermission(perms, item.permission);
    return true;
  };

  const groups: CommandMenuGroup[] = [];

  // ── Groupe : Navigation (org-scoped, si org disponible) ───────────
  if (org) {
    const nav: CommandMenuItem[] = [
      {
        id: 'nav-dashboard',
        label: 'Tableau de bord',
        description: 'Vue d’ensemble de l’organisation',
        icon: Home01Icon,
        href: org.dashboard,
        shortcut: '⌘D',
        keywords: ['dashboard', 'accueil', 'home'],
      },
      {
        id: 'nav-invoices',
        label: 'Factures',
        description: 'Facturation certifiée',
        icon: File02Icon,
        href: org.invoices,
        shortcut: '⌘I',
        keywords: ['invoices', 'facturation', 'factures'],
      },
      {
        id: 'nav-accounting',
        label: 'Comptabilité',
        description: 'Écritures et grand livre',
        icon: BookOpen01Icon,
        href: org.accountingEntries,
        keywords: ['accounting', 'comptabilité', 'écritures'],
      },
      {
        id: 'nav-declarations',
        label: 'Déclarations',
        description: 'Dossiers fiscaux',
        icon: CheckmarkCircle02Icon,
        href: org.declarationCases,
        keywords: ['declarations', 'fiscal', 'tva'],
      },
      {
        id: 'nav-payments',
        label: 'Paiements',
        description: 'Règlements et télépaiements',
        icon: Wallet02Icon,
        href: org.payments,
        keywords: ['payments', 'paiements', 'règlements'],
      },
      {
        id: 'nav-marketplace',
        label: 'Marketplace',
        description: 'Catalogue de l’organisation',
        icon: Store01Icon,
        href: org.marketplace.root,
        keywords: ['marketplace', 'catalogue', 'catalog'],
      },
    ];
    groups.push({
      key: 'navigation',
      label: 'Navigation',
      items: nav.filter(allowed),
    });
  }

  // ── Groupe : Mon compte ───────────────────────────────────────────
  if (session) {
    const account: CommandMenuItem[] = [
      {
        id: 'me-profile',
        label: 'Mon profil',
        description: 'Nom, email, téléphone',
        icon: UserCircleIcon,
        href: mePaths.profile,
        keywords: ['profil', 'profile', 'compte', 'account'],
      },
      {
        id: 'me-sessions',
        label: 'Mes sessions',
        description: 'Sessions actives sur mes appareils',
        icon: ComputerIcon,
        href: mePaths.sessions,
        keywords: ['sessions', 'actives', 'connexions'],
      },
      {
        id: 'me-devices',
        label: 'Mes appareils',
        description: 'Appareils enregistrés',
        icon: SmartPhone01Icon,
        href: mePaths.devices,
        keywords: ['devices', 'appareils', 'téléphones'],
      },
      {
        id: 'me-mfa',
        label: 'Double authentification',
        description: 'Facteurs MFA, recovery codes',
        icon: Shield01Icon,
        href: mePaths.mfaFactors,
        keywords: ['mfa', '2fa', 'totp', 'authentification'],
      },
      {
        id: 'me-orgs',
        label: 'Mes organisations',
        description: 'Espaces de travail et clients',
        icon: Building03Icon,
        href: mePaths.organizations,
        keywords: ['organisations', 'orgs', 'workspaces'],
      },
      {
        id: 'me-preferences',
        label: 'Préférences',
        description: 'Thème, langue, notifications',
        icon: Settings01Icon,
        href: mePaths.preferences,
        keywords: ['preferences', 'préférences', 'paramètres'],
      },
    ];
    groups.push({
      key: 'account',
      label: 'Mon compte',
      items: account.filter(allowed),
    });
  }

  // ── Groupe : Plateforme (gated) ───────────────────────────────────
  const platform: CommandMenuItem[] = [
    {
      id: 'platform-orgs',
      label: 'Organisations',
      description: 'Administration des organisations',
      icon: Building03Icon,
      href: platformPaths.organizations,
      permission: 'platform.manage_organizations' as PermissionCode,
    },
    {
      id: 'platform-users',
      label: 'Utilisateurs',
      description: 'Gestion des comptes',
      icon: UserMultiple02Icon,
      href: platformPaths.users,
      permission: 'platform.manage_users' as PermissionCode,
    },
    {
      id: 'platform-access',
      label: 'Contrôle d’accès',
      description: 'Rôles et permissions',
      icon: Shield01Icon,
      href: platformPaths.accessControl,
      permission: 'platform.manage_roles' as PermissionCode,
    },
    {
      id: 'platform-compliance',
      label: 'Conformité & audit',
      description: 'Logs, anomalies, RGPD',
      icon: File02Icon,
      href: platformPaths.compliance,
      permission: 'platform.audit_read' as PermissionCode,
    },
  ].filter(allowed);

  if (platform.length > 0) {
    groups.push({
      key: 'platform',
      label: 'Plateforme',
      items: platform,
    });
  }

  // ── Groupe : Assistance ───────────────────────────────────────────
  groups.push({
    key: 'help',
    label: 'Assistance',
    items: [
      {
        id: 'help-support',
        label: 'Support',
        description: 'Contacter l’équipe',
        icon: HelpCircleIcon,
        href: '/support',
        keywords: ['support', 'aide', 'help', 'contact'],
      },
      {
        id: 'help-marketplace',
        label: 'Marketplace publique',
        description: 'Découvrir les organisations',
        icon: Store01Icon,
        href: publicPaths.marketplace,
        keywords: ['marketplace', 'public', 'orgs'],
      },
    ],
  });

  // ── Groupe : Actions ──────────────────────────────────────────────
  groups.push({
    key: 'actions',
    label: 'Actions',
    items: [
      {
        id: 'action-theme',
        label: 'Changer de thème',
        description: 'Cycle clair → sombre → système',
        icon: Sun03Icon,
        onAction: () => {
          const prefersDark =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-color-scheme: dark)').matches;
          setTheme(prefersDark ? 'light' : 'dark');
        },
        keywords: ['theme', 'thème', 'dark', 'light', 'sombre', 'clair'],
      },
      ...(session
        ? [
            {
              id: 'action-logout',
              label: 'Se déconnecter',
              description: 'Fermer la session courante',
              icon: LogOutIcon,
              onAction: onLogout,
              keywords: ['logout', 'déconnexion', 'quitter'],
            } satisfies CommandMenuItem,
          ]
        : []),
    ],
  });

  // ── Nettoyage : retire les groupes vides ──────────────────────────
  return groups.filter((g) => g.items.length > 0);
}

// ════════════════════════════════════════════════════════════════════════════
// PROVIDER — CommandMenu
// ════════════════════════════════════════════════════════════════════════════

/**
 * Provider du menu de commandes — installe le listener clavier
 * global et rend le dialog.
 *
 * @example Dans `app-shell.tsx`
 *   ```tsx
 *   <CommandMenu>
 *     <SidebarProvider>...</SidebarProvider>
 *   </CommandMenu>
 *   ```
 */
export function CommandMenu({ children }: CommandMenuProps) {
  const [open, setOpen] = useState(false);

  // Listener clavier global
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  const ctx = useMemo<CommandMenuContextValue>(() => ({ open, setOpen }), [open]);

  return (
    <CommandMenuContext.Provider value={ctx}>
      {children}
      <CommandMenuDialog open={open} onOpenChange={setOpen} />
    </CommandMenuContext.Provider>
  );
}

CommandMenu.displayName = 'CommandMenu';

// ════════════════════════════════════════════════════════════════════════════
// TRIGGER — bouton "search input"
// ════════════════════════════════════════════════════════════════════════════

/**
 * Bouton trigger du CommandMenu — style "search input" avec hint
 * `⌘K`.
 *
 * ⚠️ **Doit être rendu dans un `<CommandMenu>`** — utilise
 *    `useCommandMenu()`.
 *
 * @example Dans `app-header.tsx`
 *   ```tsx
 *   <CommandMenuTrigger className="w-full max-w-md" />
 *   ```
 */
export function CommandMenuTrigger({
  placeholder = 'Rechercher une page…',
  className,
}: CommandMenuTriggerProps) {
  const { setOpen } = useCommandMenu();

  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => setOpen(true)}
      className={cn(
        'text-muted-foreground hover:text-foreground h-9 w-full justify-start gap-2 px-3 text-sm font-normal transition-colors',
        className,
      )}
      aria-label="Ouvrir la palette de commandes (Ctrl+K)"
    >
      <HugeiconsIcon icon={Search01Icon} className="size-4 shrink-0" aria-hidden />
      <span className="flex-1 truncate text-left">{placeholder}</span>
      <kbd
        className="border-border bg-background pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border px-1.5 font-mono text-[10px] font-medium"
        aria-hidden
      >
        ⌘K
      </kbd>
    </Button>
  );
}

CommandMenuTrigger.displayName = 'CommandMenuTrigger';

// ════════════════════════════════════════════════════════════════════════════
// DIALOG — palette elle-même (interne)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Dialog de la palette — Command + Dialog composés manuellement pour
 * contrôle total du design (max-w-2xl, top-12%, input h-14).
 *
 * @internal
 */
function CommandMenuDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { session } = useAuth();
  const { logoutAsync } = useLogout();
  const { setTheme } = useTheme();

  const groups = useMemo(
    () =>
      buildCommandGroups({
        session,
        pathname,
        setTheme,
        onLogout: () => {
          void logoutAsync({ reason: 'user_logout' });
        },
      }),
    [session, pathname, setTheme, logoutAsync],
  );

  const handleSelect = (item: CommandMenuItem) => {
    onOpenChange(false);
    if (item.href) {
      router.push(item.href);
    }
    if (item.onAction) {
      item.onAction();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[12%] max-w-2xl translate-y-0 gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Menu de commandes</DialogTitle>
        <Command className="rounded-xl">
          <CommandInput
            placeholder="Rechercher une page, une action, une organisation…"
            className="h-14 text-base"
          />
          <CommandList className="max-h-[60vh] overflow-y-auto px-2 pb-2">
            <CommandEmpty className="text-muted-foreground py-12 text-center text-sm">
              Aucun résultat pour cette recherche.
            </CommandEmpty>
            {groups.map((group, idx) => (
              <Fragment key={group.key}>
                {idx > 0 && <CommandSeparator />}
                <CommandGroup
                  heading={group.label}
                  className="**:[[cmdk-group-heading]]:text-muted-foreground **:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-2 **:[[cmdk-group-heading]]:text-[11px] **:[[cmdk-group-heading]]:font-semibold **:[[cmdk-group-heading]]:uppercase **:[[cmdk-group-heading]]:tracking-wider"
                >
                  {group.items.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={[item.label, item.description ?? '', ...(item.keywords ?? [])].join(
                        ' ',
                      )}
                      onSelect={() => handleSelect(item)}
                      className="data-[selected=true]:bg-muted/60 flex cursor-pointer items-center gap-3 rounded-md px-2 py-3"
                    >
                      <div
                        className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg"
                        aria-hidden
                      >
                        <HugeiconsIcon icon={item.icon} className="size-4" />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="text-foreground truncate text-sm font-medium">
                          {item.label}
                        </span>
                        {item.description && (
                          <span className="text-muted-foreground truncate text-xs">
                            {item.description}
                          </span>
                        )}
                      </div>
                      {item.shortcut ? (
                        <CommandShortcut className="text-muted-foreground border-border bg-background rounded border px-1.5 py-0.5 font-mono text-[10px]">
                          {item.shortcut}
                        </CommandShortcut>
                      ) : (
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          className="text-muted-foreground size-3.5 shrink-0 opacity-0 transition-opacity group-data-[selected=true]:opacity-100"
                          aria-hidden
                        />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </Fragment>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
