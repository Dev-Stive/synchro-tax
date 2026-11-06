/**
 * Rôle : **Menu utilisateur** — déclencheur avatar + nom + email +
 * `<DropdownMenu>` contenant : en-tête utilisateur, navigation vers
 * profil/préférences/sécurité, sélecteur de langue (sub-menu),
 * déconnexion avec confirmation. Style inspiré du `NavUser` shadcn
 * (avatar + name + email + chevron + dropdown complet) mais :
 *
 *   - **intégration locale switcher** (`<LocaleSwitcherMenuItem />`
 *     en sub-menu) ;
 *   - **déconnexion avec confirmation destructive** (`<ConfirmDialog>`
 *     + `useLogout`) — pattern dropdown-safe ;
 *   - **sizes augmentés** — `size-10` avatar, `h-14` trigger, `p-3`
 *     padding, `text-base` nom ;
 *   - **JSDoc complète** sur chaque attribut.
 *
 * **2 variants** :
 *
 *   1. **`variant="default"`** — trigger large (avatar + nom + email +
 *      chevron). `h-14` (56px) dans les headers/footers, toujours
 *      lisible. Usage : `app-header` desktop, `app-footer`.
 *
 *   2. **`variant="compact"`** — trigger avatar seul (`size-10`),
 *      chevron masqué. Usage : topbars très denses, mobile.
 *
 * **Sizes** (variants `default` uniquement) :
 *
 *   - **`size="md"`** (défaut) — avatar `size-10`, trigger `h-14`,
 *     texte `text-sm` (nom) / `text-xs` (email).
 *   - **`size="lg"`** — avatar `size-12`, trigger `h-16`, texte
 *     `text-base` / `text-sm`. Aligné sur `SidebarMenuButton size="lg"`
 *     (sidebar footer).
 *
 * ⚠️ **Déconnexion — `ConfirmDialog` + `useLogout`** — PAS via
 *    `<LogoutConfirm>` : ce dernier utilise `cloneElement + onClick`
 *    (incompatible avec `<DropdownMenuItem>` qui utilise `onSelect`
 *    et démonte son contenu). Le pattern retenu :
 *
 *    ```tsx
 *    <DropdownMenuItem onSelect={(e) => { e.preventDefault(); setLogoutOpen(true); }}>
 *      Se déconnecter
 *    </DropdownMenuItem>
 *    <ConfirmDialog open={logoutOpen} onOpenChange={setLogoutOpen} ... />
 *    ```
 *
 *    Le `ConfirmDialog` est rendu en FRÈRE du `DropdownMenuContent`
 *    (jamais dedans, sinon Radix le démonte). Voir le rendu final.
 *
 * ⚠️ **Locale switcher — sub-menu natif** — `<LocaleSwitcherMenuItem />`
 *    est un `<DropdownMenuSub>` qui gère automatiquement :
 *      - ouverture au clic ;
 *      - chevron back ;
 *      - clavier (`ArrowRight` / `ArrowLeft`).
 *    Le parent n'a RIEN à câbler.
 *
 * ⚠️ **Position du dropdown (`side`)** — par défaut `'bottom'`. Dans
 *    une sidebar (footer), passer `side="right"` (desktop) et
 *    `side="bottom"` (mobile) via `useSidebar().isMobile`. Le
 *    composant ne lit PAS `useSidebar()` directement — il peut être
 *    utilisé hors sidebar (header, footer).
 *
 * ⚠️ **Gestion des états** — `session?.user` peut être `undefined`
 *    (session en cours de chargement, SSR initial). Le composant
 *    affiche un **placeholder visuel** (`AvatarFallback` + label
 *    « Chargement… ») sans crash. `logout.isPending` gèle le dialog
 *    de confirmation.
 *
 * ⚠️ **Cleanup sessionStorage logoutToken** — non applicable ici
 *    (géré par `useLogout.onSettled`).
 *
 * ⚠️ **i18n — clés utilisées** :
 *      - `common.userMenu.myProfile`        → « Mon profil »
 *      - `common.userMenu.preferences`      → « Préférences »
 *      - `common.userMenu.security`         → « Sécurité »
 *      - `common.userMenu.logout`           → « Se déconnecter »
 *      - `common.userMenu.logoutTitle`      → « Se déconnecter ? »
 *      - `common.userMenu.logoutDescription`→ « Vous serez déconnecté… »
 *      - `common.userMenu.cancel`           → « Annuler »
 *      - `common.userMenu.loading`          → « Chargement… »
 *      - `navigation.language`              → « Langue » (via LocaleSwitcherMenuItem)
 *    Fallbacks FR inline dans le composant — un catalogue incomplet
 *    ne casse rien.
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`)
 *   - `@/providers/auth-provider` (`useAuth`)
 *   - `@/features/auth/hooks/auth/use-logout` (`useLogout`)
 *   - `@/components/common/confirm-dialog` (`ConfirmDialog`)
 *   - `@/components/layout/locale-switcher` (`LocaleSwitcherMenuItem`)
 *   - `@workspace/ui/components/avatar` (`Avatar`, `AvatarFallback`)
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@workspace/ui/components/dropdown-menu` (`DropdownMenu`,
 *     `DropdownMenuContent`, `DropdownMenuGroup`, `DropdownMenuItem`,
 *     `DropdownMenuLabel`, `DropdownMenuSeparator`,
 *     `DropdownMenuTrigger`)
 *   - `@hugeicons/core-free-icons` (`ChevronDownIcon`,
 *     `UserCircleIcon`, `Settings01Icon`, `Shield01Icon`,
 *     `LogOutIcon`, `ChevronRight01Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-header.tsx` — `<UserMenu side="bottom" />`
 *   - `components/layout/app-sidebar.tsx` (footer) —
 *     `<UserMenu size="lg" side="right" variant="default" />`
 *   - `components/layout/public-site-header.tsx` (si authentifié) —
 *     `<UserMenu variant="compact" side="bottom" />`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions)
 */

'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import {
  ChevronDownIcon,
  LogOutIcon,
  Settings01Icon,
  Shield01Icon,
  UserCircleIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { LocaleSwitcherMenuItem } from '@/components/layout/locale-switcher';
import { useLogout } from '@/features/auth/hooks/auth/use-logout';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';
import { Avatar, AvatarFallback } from '@workspace/ui/components/avatar';
import { Button } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variante visuelle du menu utilisateur.
 */
export type UserMenuVariant = 'default' | 'compact';

/**
 * Taille du trigger (variant `default` uniquement).
 */
export type UserMenuSize = 'md' | 'lg';

/**
 * Côté d'ouverture du `<DropdownMenuContent>`.
 */
export type UserMenuSide = 'top' | 'bottom' | 'left' | 'right';

/**
 * Props du `<UserMenu>`.
 */
export interface UserMenuProps {
  /**
   * Variante visuelle (défaut `'default'`).
   */
  variant?: UserMenuVariant;

  /**
   * Taille du trigger (défaut `'md'`). Ignorée pour `compact`.
   */
  size?: UserMenuSize;

  /**
   * Côté d'ouverture du dropdown (défaut `'bottom'`). Dans une
   * sidebar footer, passer `'right'` (desktop) — voir `useSidebar()`.
   */
  side?: UserMenuSide;

  /**
   * Alignement horizontal du dropdown (défaut `'end'`).
   */
  align?: 'start' | 'center' | 'end';

  /**
   * Afficher l'item « Préférences » (défaut `true`).
   * Masquer sur les headers denses où la place manque.
   */
  showPreferences?: boolean;

  /**
   * Afficher l'item « Sécurité » (défaut `true`).
   */
  showSecurity?: boolean;

  /**
   * Afficher le sélecteur de langue (défaut `true`).
   */
  showLocaleSwitcher?: boolean;

  /**
   * Raison du logout (audit) — transmise à `useLogout`. Défaut
   * `'user_logout'`.
   */
  logoutReason?: string;

  /**
   * Classe CSS additionnelle sur le trigger.
   */
  className?: string;

  /**
   * Classe CSS additionnelle sur le `<DropdownMenuContent>`.
   */
  contentClassName?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Mapping taille → classes de trigger (variant `default`).
 */
const TRIGGER_SIZE_CLASSES: Record<UserMenuSize, string> = {
  md: 'h-14 gap-3 rounded-lg px-2',
  lg: 'h-16 gap-3 rounded-lg px-3',
};

/**
 * Mapping taille → classes d'avatar.
 */
const AVATAR_SIZE_CLASSES: Record<UserMenuSize, string> = {
  md: 'size-10',
  lg: 'size-12',
};

/**
 * Mapping taille → classes de texte (nom principal).
 */
const NAME_SIZE_CLASSES: Record<UserMenuSize, string> = {
  md: 'text-sm',
  lg: 'text-base',
};

/**
 * Mapping taille → classes de texte (email/sous-titre).
 */
const EMAIL_SIZE_CLASSES: Record<UserMenuSize, string> = {
  md: 'text-xs',
  lg: 'text-sm',
};

/**
 * Largeur minimum du dropdown.
 */
const CONTENT_WIDTH_CLASSES: Record<UserMenuSize, string> = {
  md: 'w-72',
  lg: 'w-80',
};

// ════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Extrait les initiales d'un nom (2 chars max).
 */
function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Menu utilisateur — avatar + nom + email + dropdown complet.
 *
 * @example Header desktop
 *   ```tsx
 *   <UserMenu side="bottom" align="end" />
 *   ```
 *
 * @example Sidebar footer
 *   ```tsx
 *   <UserMenu size="lg" side="right" align="end" />
 *   ```
 *
 * @example Header compact (avatar seul)
 *   ```tsx
 *   <UserMenu variant="compact" side="bottom" align="end" />
 *   ```
 */
export function UserMenu({
  variant = 'default',
  size = 'md',
  side = 'bottom',
  align = 'end',
  showPreferences = true,
  showSecurity = true,
  showLocaleSwitcher = true,
  logoutReason = 'user_logout',
  className,
  contentClassName,
}: UserMenuProps) {
  const { session } = useAuth();
  const t = useTranslations('common.userMenu');
  const { logoutAsync, isPending: isLogoutPending } = useLogout();
  const [logoutOpen, setLogoutOpen] = useState(false);

  // ── Résolution nom/email/initiales ───────────────────────────────
  const user = session?.user;
  const displayName = useMemo(() => {
    if (!user) return t.has('loading') ? t('loading') : 'Chargement…';
    return user.fullName ?? user.email ?? user.phoneE164 ?? 'Utilisateur';
  }, [user, t]);
  const displayEmail = user?.email ?? user?.phoneE164 ?? '';
  const initials = useMemo(() => getInitials(displayName), [displayName]);

  const isCompact = variant === 'compact';

  // ── Trigger ──────────────────────────────────────────────────────
  const triggerContent = isCompact ? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={displayName}
      className={cn('size-10', className)}
    >
      <Avatar className="size-10">
        <AvatarFallback className="bg-primary/10 text-primary text-sm font-bold">
          {initials}
        </AvatarFallback>
      </Avatar>
    </Button>
  ) : (
    <Button
      variant="ghost"
      className={cn(TRIGGER_SIZE_CLASSES[size], 'w-full justify-start', className)}
    >
      <Avatar className={AVATAR_SIZE_CLASSES[size]}>
        <AvatarFallback className="bg-primary/10 text-primary text-sm font-bold">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="grid min-w-0 flex-1 text-left leading-tight">
        <span className={cn('text-foreground truncate font-semibold', NAME_SIZE_CLASSES[size])}>
          {displayName}
        </span>
        {displayEmail && (
          <span className={cn('text-muted-foreground truncate', EMAIL_SIZE_CLASSES[size])}>
            {displayEmail}
          </span>
        )}
      </div>
      <HugeiconsIcon
        icon={ChevronDownIcon}
        className="text-muted-foreground size-4 shrink-0"
        aria-hidden
      />
    </Button>
  );

  // ── Logout handler ───────────────────────────────────────────────
  const handleConfirmLogout = async () => {
    try {
      await logoutAsync({ reason: logoutReason });
    } catch {
      // Silencieux — useLogout.onSettled a déjà forcé le cleanup
      // client-side (cache, session, redirect).
    } finally {
      setLogoutOpen(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════
  // RENDU
  // ══════════════════════════════════════════════════════════════════
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={triggerContent} />

        <DropdownMenuContent
          side={side}
          align={align}
          sideOffset={6}
          className={cn(CONTENT_WIDTH_CLASSES[size], 'rounded-lg p-2', contentClassName)}
        >
          {/* ── En-tête utilisateur ─────────────────────────────── */}
          <DropdownMenuLabel className="p-0 font-normal">
            <div className="flex items-center gap-3 px-2 py-2.5">
              <Avatar className="size-11">
                <AvatarFallback className="bg-primary text-primary-foreground text-sm font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="grid min-w-0 flex-1 leading-tight">
                <span className="text-foreground truncate text-sm font-semibold">
                  {displayName}
                </span>
                {displayEmail && (
                  <span className="text-muted-foreground truncate text-xs">{displayEmail}</span>
                )}
              </div>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          {/* ── Navigation principale ────────────────────────────── */}
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link href="/me" />} className="gap-2.5 py-2.5 text-sm">
              <HugeiconsIcon
                icon={UserCircleIcon}
                className="text-muted-foreground size-4"
                aria-hidden
              />
              <span>{t.has('myProfile') ? t('myProfile') : 'Mon profil'}</span>
            </DropdownMenuItem>
            {showPreferences && (
              <DropdownMenuItem
                render={<Link href="/me/preferences" />}
                className="gap-2.5 py-2.5 text-sm"
              >
                <HugeiconsIcon
                  icon={Settings01Icon}
                  className="text-muted-foreground size-4"
                  aria-hidden
                />
                <span>{t.has('preferences') ? t('preferences') : 'Préférences'}</span>
              </DropdownMenuItem>
            )}
            {showSecurity && (
              <DropdownMenuItem
                render={<Link href="/me/security" />}
                className="gap-2.5 py-2.5 text-sm"
              >
                <HugeiconsIcon
                  icon={Shield01Icon}
                  className="text-muted-foreground size-4"
                  aria-hidden
                />
                <span>{t.has('security') ? t('security') : 'Sécurité'}</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {/* ── Locale switcher (sub-menu) ───────────────────────── */}
          {showLocaleSwitcher && <LocaleSwitcherMenuItem />}

          <DropdownMenuSeparator />

          {/* ── Logout ───────────────────────────────────────────── */}
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              setLogoutOpen(true);
            }}
            className="text-destructive focus:text-destructive focus:bg-destructive/10 gap-2.5 py-2.5 text-sm"
          >
            <HugeiconsIcon icon={LogOutIcon} className="size-4" aria-hidden />
            <span>{t.has('logout') ? t('logout') : 'Se déconnecter'}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* ── Dialog de confirmation (FRÈRE du dropdown) ─────────── */}
      <ConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        onConfirm={handleConfirmLogout}
        isPending={isLogoutPending}
        variant="destructive"
        title={t.has('logoutTitle') ? t('logoutTitle') : 'Se déconnecter ?'}
        description={
          t.has('logoutDescription')
            ? t('logoutDescription')
            : 'Vous serez déconnecté de cet appareil. Reconnectez-vous pour accéder à nouveau à vos données.'
        }
        confirmLabel={t.has('logout') ? t('logout') : 'Se déconnecter'}
        cancelLabel={t.has('cancel') ? t('cancel') : 'Annuler'}
      />
    </>
  );
}

UserMenu.displayName = 'UserMenu';
