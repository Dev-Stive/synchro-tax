/**
 * Rôle : **Listing + sélecteur des organisations accessibles** —
 * groupé par rôle d'accès en timeline (style `StepForm`).
 *
 * **Structure** :
 *
 *   ```
 *   ● Staff (3)                [badge count]
 *   ┃
 *   ┃  [grid ou table de 3 cards]
 *   ┃
 *   ○ Customer (2)
 *   ┃
 *   ┃  [grid ou table de 2 cards]
 *   ┃
 *   ○ Supplier (1)
 *   ┃
 *   ┃  [grid ou table de 1 card]
 *   ```
 *
 * Le groupement suit l'ordre `staff → customer → supplier`. Les
 * groupes vides sont omis. Chaque groupe porte un badge de count
 * dans le header.
 *
 * **Vues** :
 *   - **`grid`** — cartes compactes avec couverture et logo réels,
 *     nom, rôle lisible avec icône et infobulle, statut de vérification,
 *     visibilité Marketplace, localisation et progression du dossier.
 *   - **`table`** — lignes responsives avec logo, nom, rôle avec
 *     libellé et icône de rôle, statut et visibilité Marketplace; les indicateurs
 *     invitations, membres actifs et notifications sont regroupés à droite.
 *
 * **Fallback logo** — si `organization.logoUrl` est `null`, affiche
 * `<Building03Icon />` centré dans un carré `bg-muted/70 text-primary`.
 * **Aucune image fictive** — la couverture n'est affichée que si le DTO
 * en fournit une; le logo absent utilise une icône de remplacement.
 *
 * **Sélection** :
 *   1. `setCurrentSessionOrganization(org.id)` (BFF)
 *   2. Mise à jour de la session locale (context)
 *   3. `router.push(organizationPath(org))`
 *
 *   Pendant l'appel, un overlay de progression en étapes couvre la liste.
 *   Les cards sont désactivées jusqu'à la fin de la mutation; si celle-ci
 *   échoue, l'overlay disparaît et une notification explicite est affichée.
 *
 * ⚠️ **Animations Framer Motion** — chaque card a
 *    `initial={{ opacity: 0, y: 8 }}` + `animate={{ opacity: 1, y: 0 }}`
 *    avec un delay échelonné (`Math.min(index * 0.035, 0.2)`) pour
 *    un stagger subtil. Le delay est cappé à 200ms — au-delà, la
 *    dernière card "traîne" visuellement.
 *
 * ⚠️ **Données réelles uniquement** — le composant n'invente RIEN.
 *    Si `organization.details` est `null` (permissions insuffisantes
 *    ou org non publiée), les champs détaillés ne sont pas rendus
 *    (conditionnels explicites dans le JSX). Pareil pour
 *    `organization.overview.*` (chaque champ peut être absent).
 *
 * ⚠️ **`countryName`** — dérivé via `Intl.DisplayNames([locale],
 *    { type: 'region' }).of(code)`. Fallback : `countryCode` brut si
 *    la locale n'a pas la traduction (rare).
 *
 * ⚠️ **Card wrapper** — `<button>` (pas `<a>`) : on doit faire
 *    l'appel BFF `setCurrentSessionOrganization` AVANT la
 *    navigation. Un `<a href>` naviguerait sans mise à jour de
 *    session.
 *
 * ⚠️ **A11y** — `aria-label` sur chaque card = `"{open} {displayName}"`
 *    (contexte lecteur d'écran). `aria-busy` sur la card en cours
 *    de sélection. `aria-labelledby` sur chaque `<section>`.
 *
 * Dépend de :
 *   - `react` (`useState`, `useTransition`)
 *   - `next-intl` (`useLocale`, `useTranslations`)
 *   - `framer-motion` (`motion`)
 *   - `@hugeicons/core-free-icons` (`ArrowRight01Icon`,
 *     `Building03Icon`, `Calendar03Icon`, `Clock01Icon`,
 *     `Coins01Icon`, `Globe02Icon`, `Location01Icon`,
 *     `Mail01Icon`, `Call02Icon`, `UserGroupIcon`,
 *     `UserMultiple02Icon`, `Loading03Icon`, `Store01Icon`,
 *     `Notification01Icon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`, `IconSvgElement`)
 *   - `@/i18n/navigation` (`useRouter`)
 *   - `@/lib/api/errors` (`getErrorMessage`, `toApiError`)
 *   - `@/lib/utils/organization-path` (`organizationPath`)
 *   - `@/providers/auth-provider` (`useAuth`)
 *   - `./client-api` (`setCurrentSessionOrganization`)
 *   - `./api` (`MyOrganization`)
 *   - `@workspace/ui/components/toast` (`toast`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `features/me/organizations/organization-dashboard.tsx`
 */

'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';

import {
  ArrowRight01Icon,
  Building03Icon,
  CheckmarkBadge01Icon,
  CheckmarkCircle02Icon,
  CrownIcon,
  FileEditIcon,
  Globe02Icon,
  Loading03Icon,
  LockIcon,
  Location01Icon,
  Mail01Icon,
  Notification01Icon,
  Shield01Icon,
  Store01Icon,
  UserGroupIcon,
  UserMultiple02Icon,
  UserCircleIcon,
  ViewIcon,
  Wallet02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { useRouter } from '@/i18n/navigation';
import { getErrorMessage, toApiError } from '@/lib/api/errors';
import { organizationPath } from '@/lib/utils/organization-path';
import { useAuth } from '@/providers/auth-provider';
import { toast } from '@workspace/ui/components/toast';
import { cn } from '@workspace/ui/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@workspace/ui/components/tooltip';
import { StatusBadge } from '@/components/common/status-badge';

import type { MyOrganization } from './api';
import { setCurrentSessionOrganization } from './client-api';
import {
  OrganizationSwitchProgress,
  type OrganizationSwitchStage,
} from './organization-switch-progress';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

type ViewMode = 'grid' | 'table';
type OrganizationKind = MyOrganization['kind'];

interface OrganizationSelectionListProps {
  /** Organisations filtrées (recherche éventuelle côté parent). */
  organizations: MyOrganization[];
  /** Vue : cards (grid) ou rows (table). */
  viewMode: ViewMode;
}

interface OrganizationCardLabels {
  open: string;
  activeMembers: string;
  invitations: string;
  notifications: string;
  verificationProgress: {
    title: string;
    completed: string;
    missing: string;
    fields: Record<VerificationField, string>;
  };
  verification: string;
  certifiedOrganization: string;
  marketplacePublic: string;
  marketplacePrivate: string;
}

type VerificationField = 'sector' | 'location' | 'address' | 'contact' | 'logo';

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ════════════════════════════════════════════════════════════════════════════

const ROLE_ORDER: OrganizationKind[] = ['staff', 'customer', 'supplier'];

const ROLE_ICONS: Record<OrganizationKind, IconSvgElement> = {
  staff: Building03Icon,
  customer: UserGroupIcon,
  supplier: Store01Icon,
};

const ACCESS_ROLE_ICONS: Record<string, IconSvgElement> = {
  org_owner: CrownIcon,
  org_admin: Shield01Icon,
  accountant: Wallet02Icon,
  preparer: FileEditIcon,
  approver: CheckmarkCircle02Icon,
  viewer: ViewIcon,
};

const ACCESS_ROLE_TONES: Record<string, string> = {
  org_owner: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  org_admin: 'bg-primary/10 text-primary',
  accountant: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  preparer: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  approver: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  viewer: 'bg-muted text-muted-foreground',
};

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

export function OrganizationSelectionList({
  organizations,
  viewMode,
}: OrganizationSelectionListProps) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('organizations');
  const tDash = useTranslations('organizations.dashboard');
  const tCard = useTranslations('organizations.dashboard.card');
  const { session, setSession } = useAuth();
  const [isPending, startTransition] = useTransition();
  const [isSaving, setIsSaving] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [switchStage, setSwitchStage] = useState<OrganizationSwitchStage>('preparing');

  const groups = groupByRole(organizations);
  const busy = isPending || isSaving;
  const getAccessRoleLabel = (roleCode: string | null | undefined): string | null => {
    switch (roleCode) {
      case 'org_owner':
        return t('roles.access.org_owner');
      case 'org_admin':
        return t('roles.access.org_admin');
      case 'accountant':
        return t('roles.access.accountant');
      case 'preparer':
        return t('roles.access.preparer');
      case 'approver':
        return t('roles.access.approver');
      case 'viewer':
        return t('roles.access.viewer');
      case undefined:
      case null:
        return null;
      default:
        return roleCode
          .split('_')
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(' ');
    }
  };

  async function selectOrganization(organization: MyOrganization) {
    const key = `${organization.id}-${organization.kind}`;
    setSelectedKey(key);
    setIsSaving(true);
    try {
      setSwitchStage('session');
      const updated = await setCurrentSessionOrganization(organization.id);
      if (session) {
        setSession({
          ...session,
          currentOrganizationId: updated.organizationId,
        });
      }
      setSwitchStage('opening');
      startTransition(() => router.push(organizationPath(organization)));
    } catch (error) {
      setSelectedKey(null);
      setIsSaving(false);
      toast.add({
        type: 'error',
        description: getErrorMessage(toApiError(error)),
      });
    }
  }

  // ── Labels communs (résolus une seule fois) ─────────────────────
  const cardLabels: OrganizationCardLabels = {
    open: tDash('openOrganization'),
    activeMembers: tCard('activeMembers'),
    invitations: tCard('invitations'),
    notifications: tCard('notifications'),
    verificationProgress: {
      title: tCard('verificationProgress.title'),
      completed: tCard('verificationProgress.completed'),
      missing: tCard('verificationProgress.missing'),
      fields: {
        sector: tCard('verificationProgress.fields.sector'),
        location: tCard('verificationProgress.fields.location'),
        address: tCard('verificationProgress.fields.address'),
        contact: tCard('verificationProgress.fields.contact'),
        logo: tCard('verificationProgress.fields.logo'),
      },
    },
    verification: tCard('verification'),
    certifiedOrganization: tCard('certifiedOrganization'),
    marketplacePublic: tCard('marketplacePublic'),
    marketplacePrivate: tCard('marketplacePrivate'),
  };

  return (
    <>
      {isSaving && <OrganizationSwitchProgress stage={switchStage} overlay />}
      <div aria-busy={busy}>
        <ol className="relative">
          {groups.map((group, groupIndex) => {
            const RoleIcon = ROLE_ICONS[group.kind];
            const isLast = groupIndex === groups.length - 1;

            return (
              <li
                key={group.kind}
                className={cn('relative flex gap-4 sm:gap-5', !isLast && 'pb-8')}
              >
                {/* ── Timeline marker + ligne ─────────────────────── */}
                <div className="flex flex-col items-center">
                  <span
                    className="bg-primary/10 text-primary ring-background flex size-9 shrink-0 items-center justify-center rounded-full ring-4 sm:size-10"
                    aria-hidden="true"
                  >
                    <HugeiconsIcon icon={RoleIcon} className="size-4 sm:size-5" />
                  </span>
                  <span className="bg-border mt-2 w-px flex-1" aria-hidden="true" />
                </div>

                {/* ── Contenu du groupe ───────────────────────────── */}
                <div className="min-w-0 flex-1">
                  <div className="mb-3">
                    <div className="flex items-center gap-2.5">
                      <h2
                        id={`organization-group-${group.kind}`}
                        className="text-sm font-semibold tracking-tight"
                      >
                        {t(`roles.${group.kind}`)}
                      </h2>
                      <span className="text-muted-foreground bg-muted/70 rounded-full px-2 py-0.5 text-[10px] tabular-nums">
                        {group.organizations.length}
                      </span>
                    </div>
                    <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                      {t(`dashboard.groupDescriptions.${group.kind}`)}
                    </p>
                  </div>

                  <div
                    className={cn(
                      viewMode === 'grid'
                        ? 'grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3'
                        : 'divide-border/60 divide-y',
                    )}
                  >
                    {group.organizations.map((organization, index) => {
                      const key = `${organization.id}-${organization.kind}`;
                      return (
                        <motion.div
                          key={key}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.22,
                            delay: Math.min(index * 0.035, 0.2),
                            ease: 'easeOut',
                          }}
                        >
                          <OrganizationCard
                            organization={organization}
                            locale={locale}
                            viewMode={viewMode}
                            isBusy={busy}
                            isSelected={selectedKey === key}
                            onSelect={() => void selectOrganization(organization)}
                            roleCode={organization.roleCode}
                            accessRoleLabel={getAccessRoleLabel(organization.roleCode)}
                            loadingLabel={t('loadingOrganization', {
                              organization: organization.displayName,
                            })}
                            labels={cardLabels}
                          />
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

OrganizationSelectionList.displayName = 'OrganizationSelectionList';

// ════════════════════════════════════════════════════════════════════════════
// SUBCOMPONENTS
// ════════════════════════════════════════════════════════════════════════════

function OrganizationCard({
  organization,
  locale,
  viewMode,
  isBusy,
  isSelected,
  onSelect,
  roleCode,
  accessRoleLabel,
  loadingLabel,
  labels,
}: {
  organization: MyOrganization;
  locale: string;
  viewMode: ViewMode;
  isBusy: boolean;
  isSelected: boolean;
  onSelect: () => void;
  roleCode: string | null | undefined;
  accessRoleLabel: string | null;
  loadingLabel: string;
  labels: OrganizationCardLabels;
}) {
  const details = organization.details;
  const verificationReady =
    details?.verificationStatus === 'to_complete' &&
    (details.verificationProgress?.percentage ?? 0) >= 100;
  const countryName =
    new Intl.DisplayNames([locale], { type: 'region' }).of(organization.countryCode) ??
    organization.countryCode;

  const buttonProps = {
    type: 'button' as const,
    disabled: isBusy,
    onClick: onSelect,
    'aria-label':
      isBusy && isSelected ? loadingLabel : `${labels.open} ${organization.displayName}`,
    'aria-busy': isBusy && isSelected,
  };
  const location = [details?.city, details?.region].filter(Boolean).join(', ') || countryName;

  if (viewMode === 'grid') {
    return (
      <button
        {...buttonProps}
        className={cn(
          'focus-visible:ring-ring bg-card hover:bg-card/90 ring-border/50 hover:ring-primary/30 group relative w-full overflow-hidden rounded-xl text-left shadow-sm ring-1 transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2',
          isBusy && 'cursor-wait opacity-60',
        )}
      >
        <div className="bg-muted relative h-16 overflow-hidden">
          {organization.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={organization.coverUrl}
              alt=""
              aria-hidden="true"
              className="size-full object-cover"
              loading="lazy"
            />
          )}
          <div className="from-background/35 bg-linear-to-t absolute inset-0 to-transparent" />
        </div>
        <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4">
          <div className="flex items-end justify-between gap-3">
            <OrganizationMark organization={organization} compact={false} />
            {details &&
              details.verificationStatus !== 'verified' &&
              (verificationReady ? (
                <VerificationReadyBadge label={labels.verification} />
              ) : (
                <StatusBadge status={details.verificationStatus} className="mb-1 max-w-[55%]" />
              ))}
          </div>
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
            <h3 className="max-w-full truncate text-sm font-semibold">
              {organization.displayName}
            </h3>
            {roleCode && accessRoleLabel && (
              <OrganizationAccessRoleBadge roleCode={roleCode} label={accessRoleLabel} />
            )}
            {details?.verificationStatus === 'verified' && (
              <VerifiedOrganizationBadge label={labels.certifiedOrganization} />
            )}
            {details?.verificationStatus === 'to_complete' &&
              details.verificationProgress &&
              details.verificationProgress.percentage < 100 && (
                <VerificationProgressIndicator
                  percentage={details.verificationProgress.percentage}
                  completedCount={details.verificationProgress.completedCount}
                  totalCount={details.verificationProgress.totalCount}
                  missingFields={details.verificationProgress.missingFields}
                  labels={labels.verificationProgress}
                />
              )}
          </div>
          <p className="text-muted-foreground mt-2 flex min-w-0 items-center gap-1.5 text-xs">
            <HugeiconsIcon icon={Location01Icon} className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{location}</span>
          </p>
          {details && (
            <div className="mt-2">
              <MarketplaceVisibilityBadge
                isPublic={details.isMarketplacePublic}
                publicLabel={labels.marketplacePublic}
                privateLabel={labels.marketplacePrivate}
              />
            </div>
          )}
          {details?.shortDescription && (
            <p className="text-muted-foreground mt-2 line-clamp-2 text-xs leading-relaxed">
              {details.shortDescription}
            </p>
          )}
          <div className="border-border/60 mt-3 flex flex-wrap items-center gap-1.5 border-t pt-3">
            <OrganizationMetrics organization={organization} labels={labels} />
          </div>
        </div>
      </button>
    );
  }

  return (
    <button
      {...buttonProps}
      className={cn(
        'focus-visible:ring-ring hover:bg-muted/40 group flex w-full min-w-0 items-center gap-2.5 px-2.5 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 sm:gap-4 sm:px-4',
        isBusy && 'cursor-wait opacity-60',
      )}
    >
      <OrganizationMark organization={organization} compact />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="max-w-full truncate text-sm font-medium">
            {organization.displayName}
          </span>
          {roleCode && accessRoleLabel && (
            <OrganizationAccessRoleBadge roleCode={roleCode} label={accessRoleLabel} />
          )}
          {details?.verificationStatus === 'verified' && (
            <VerifiedOrganizationBadge label={labels.certifiedOrganization} />
          )}
        </span>
        <span className="text-muted-foreground mt-1 flex min-w-0 flex-wrap items-center gap-1 text-[11px]">
          <HugeiconsIcon icon={Location01Icon} className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{location}</span>
          {details && (
            <MarketplaceVisibilityBadge
              isPublic={details.isMarketplacePublic}
              publicLabel={labels.marketplacePublic}
              privateLabel={labels.marketplacePrivate}
            />
          )}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {details?.verificationStatus === 'to_complete' &&
          details.verificationProgress &&
          details.verificationProgress.percentage < 100 && (
            <VerificationProgressIndicator
              percentage={details.verificationProgress.percentage}
              completedCount={details.verificationProgress.completedCount}
              totalCount={details.verificationProgress.totalCount}
              missingFields={details.verificationProgress.missingFields}
              labels={labels.verificationProgress}
              compact
            />
          )}
        {details &&
          details.verificationStatus !== 'verified' &&
          (verificationReady ? (
            <VerificationReadyBadge label={labels.verification} />
          ) : (
            <span className="hidden sm:inline-flex">
              <StatusBadge status={details.verificationStatus} />
            </span>
          ))}
        <OrganizationMetrics organization={organization} labels={labels} />
        {isBusy && isSelected ? (
          <HugeiconsIcon
            icon={Loading03Icon}
            className="text-primary size-4 animate-spin"
            aria-hidden
          />
        ) : (
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        )}
      </span>
    </button>
  );
}

function OrganizationAccessRoleBadge({ roleCode, label }: { roleCode: string; label: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              title={label}
              aria-label={label}
              className={cn(
                'inline-flex max-w-[12rem] shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-medium',
                ACCESS_ROLE_TONES[roleCode] ?? 'bg-muted text-muted-foreground',
              )}
            >
              <HugeiconsIcon
                icon={ACCESS_ROLE_ICONS[roleCode] ?? UserCircleIcon}
                className="size-3.5"
                aria-hidden
              />
              <span className="min-w-0 truncate">{label}</span>
            </span>
          }
        />
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function VerificationReadyBadge({ label }: { label: string }) {
  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
    >
      <HugeiconsIcon icon={Shield01Icon} className="size-3.5" aria-hidden />
      <span>{label}</span>
    </span>
  );
}

function VerifiedOrganizationBadge({ label }: { label: string }) {
  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
    >
      <HugeiconsIcon icon={CheckmarkBadge01Icon} className="size-3.5" aria-hidden />
      <span>{label}</span>
    </span>
  );
}

function MarketplaceVisibilityBadge({
  isPublic,
  publicLabel,
  privateLabel,
}: {
  isPublic: boolean;
  publicLabel: string;
  privateLabel: string;
}) {
  const label = isPublic ? publicLabel : privateLabel;

  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium leading-none',
        isPublic
          ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          : 'bg-muted/40 text-muted-foreground border-transparent',
      )}
    >
      <HugeiconsIcon icon={isPublic ? Globe02Icon : LockIcon} className="size-3" aria-hidden />
      <span>{label}</span>
    </span>
  );
}

function OrganizationMetrics({
  organization,
  labels,
}: {
  organization: MyOrganization;
  labels: OrganizationCardLabels;
}) {
  const overview = organization.overview;

  return (
    <>
      {overview.pendingInvitations && (
        <OrganizationMetric
          icon={Mail01Icon}
          label={labels.invitations}
          value={overview.pendingInvitations.total}
        />
      )}
      {overview.members && (
        <OrganizationMetric
          icon={UserMultiple02Icon}
          label={labels.activeMembers}
          value={overview.members.active}
        />
      )}
      <OrganizationMetric
        icon={Notification01Icon}
        label={labels.notifications}
        value={overview.alerts.unreadNotificationsCount}
      />
    </>
  );
}

function OrganizationMark({
  organization,
  compact,
}: {
  organization: MyOrganization;
  compact: boolean;
}) {
  return (
    <span
      className={cn(
        'bg-muted/70 text-primary flex shrink-0 items-center justify-center overflow-hidden rounded-xl',
        compact ? 'size-9' : 'size-11',
      )}
    >
      {organization.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={organization.logoUrl} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        <HugeiconsIcon
          icon={Building03Icon}
          className={compact ? 'size-4' : 'size-5'}
          aria-hidden
        />
      )}
    </span>
  );
}

function OrganizationMetric({
  icon,
  label,
  value,
}: {
  icon: IconSvgElement;
  label: string;
  value: number;
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              title={label}
              aria-label={`${label}: ${value}`}
              className="text-muted-foreground bg-muted/60 inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-full px-1.5 text-[10px] tabular-nums sm:px-2"
            >
              <HugeiconsIcon icon={icon} className="size-3.5 shrink-0" aria-hidden />
              <span>{value}</span>
            </span>
          }
        />
        <TooltipContent>
          {label}: {value}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function VerificationProgressIndicator({
  percentage,
  completedCount,
  totalCount,
  missingFields,
  labels,
  compact = false,
}: {
  percentage: number;
  completedCount: number;
  totalCount: number;
  missingFields: string[];
  labels: OrganizationCardLabels['verificationProgress'];
  compact?: boolean;
}) {
  const missingLabels = missingFields
    .filter(isVerificationField)
    .map((field) => labels.fields[field]);
  const progress = Math.max(0, Math.min(100, percentage));
  const circumference = 2 * Math.PI * 15;
  const tone =
    percentage >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : percentage >= 40
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-destructive';

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              title={`${labels.title}: ${percentage}%`}
              aria-label={`${labels.title}: ${percentage}%. ${labels.completed}: ${completedCount}/${totalCount}. ${missingLabels.join(', ')}`}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-valuetext={`${percentage}%`}
              className={cn(
                'relative inline-flex shrink-0 items-center justify-center',
                compact ? 'size-8' : 'size-10',
              )}
            >
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                <circle
                  className="text-muted"
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <circle
                  className={tone}
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - progress / 100)}
                  strokeLinecap="round"
                />
              </svg>
              {progress === 100 ? (
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  className={cn('size-4', tone)}
                  aria-hidden
                />
              ) : (
                <span className="text-[10px] font-semibold tabular-nums">{percentage}%</span>
              )}
            </span>
          }
        />
        <TooltipContent className="max-w-64">
          <p className="font-medium">{labels.title}</p>
          <p>
            {labels.completed}: {completedCount}/{totalCount}
          </p>
          {missingLabels.length > 0 && (
            <p className="mt-1">
              {labels.missing}: {missingLabels.join(', ')}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function isVerificationField(field: string): field is VerificationField {
  return ['sector', 'location', 'address', 'contact', 'logo'].includes(field);
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

function groupByRole(organizations: MyOrganization[]) {
  return ROLE_ORDER.map((kind) => ({
    kind,
    organizations: organizations.filter((organization) => organization.kind === kind),
  })).filter((group) => group.organizations.length > 0);
}
