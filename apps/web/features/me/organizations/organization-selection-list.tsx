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
 *   - **`grid`** — cards `bg-card/55 ring-border/35 rounded-xl` avec
 *     hover lift (`-translate-y-0.5` + `shadow-md`). La carte
 *     affiche TOUTES les données réelles du DTO : logo, nom, rôle,
 *     statut vérification, localisation, secteur, devise, date de
 *     rattachement, adresse, email, téléphone, site web, membres
 *     actifs/suspendus, invitations, exercice fiscal courant, années
 *     ouvertes, notifications non lues, statut marketplace,
 *     vérification (avec `verifiedAt`), mois de début fiscal, review
 *     obligatoire.
 *   - **`table`** — rows compactes `h-14`, logo + nom + rôle + statut
 *     + chevron.
 *
 * **Fallback logo** — si `organization.logoUrl` est `null`, affiche
 * `<Building03Icon />` centré dans un carré `bg-muted/70 text-primary`.
 * **Aucun cover fictif** — la carte ne montre pas d'image d'illustration
 * quand le DTO n'en fournit pas (contrairement à la V1 qui utilisait
 * un `coverFor()` Unsplash).
 *
 * **Sélection** :
 *   1. `setCurrentSessionOrganization(org.id)` (BFF)
 *   2. Mise à jour de la session locale (context)
 *   3. `router.push(organizationPath(org))`
 *
 *   Pendant l'appel, seul le card cliqué affiche un spinner +
 *   `disabled` visuel (opacity 60). Les autres cards sont `disabled`
 *   silencieusement (le `cursor-wait` reste visible sur la card
 *   active uniquement).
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
 * ⚠️ **`joinedAt`** — toujours fourni par l'endpoint (obligatoire
 *    côté DTO). Pas de fallback nécessaire. `Intl.DateTimeFormat`
 *    formatte en `dateStyle: 'medium'` (ex. "15 mars 2026").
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
  Calendar03Icon,
  Call02Icon,
  Clock01Icon,
  Coins01Icon,
  Globe02Icon,
  Loading03Icon,
  Location01Icon,
  Mail01Icon,
  Notification01Icon,
  Store01Icon,
  UserGroupIcon,
  UserMultiple02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { useRouter } from '@/i18n/navigation';
import { getErrorMessage, toApiError } from '@/lib/api/errors';
import { organizationPath } from '@/lib/utils/organization-path';
import { useAuth } from '@/providers/auth-provider';
import { toast } from '@workspace/ui/components/toast';
import { cn } from '@workspace/ui/lib/utils';

import type { MyOrganization } from './api';
import { setCurrentSessionOrganization } from './client-api';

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
  country: string;
  joined: string;
  sector: string;
  verification: string;
  activeMembers: string;
  invitations: string;
  fiscalYear: string;
  notifications: string;
  legalName: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  currency: string;
  openFiscalYears: string;
  marketplace: string;
  publicProfile: string;
  privateProfile: string;
  suspendedMembers: string;
  declarationReview: string;
  fiscalStart: string;
  verifiedAt: string;
  required: string;
  notRequired: string;
  statuses: Record<
    'to_complete' | 'in_verification' | 'verified' | 'to_correct' | 'suspended',
    string
  >;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ════════════════════════════════════════════════════════════════════════════

const ROLE_ORDER: OrganizationKind[] = ['staff', 'customer', 'supplier'];

const ROLE_ICONS: Record<OrganizationKind, IconSvgElement> = {
  staff: Building03Icon,
  customer: UserGroupIcon,
  supplier: Store01Icon,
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

  const groups = groupByRole(organizations);
  const busy = isPending || isSaving;

  async function selectOrganization(organization: MyOrganization) {
    const key = `${organization.id}-${organization.kind}`;
    setSelectedKey(key);
    setIsSaving(true);
    try {
      const updated = await setCurrentSessionOrganization(organization.id);
      if (session) {
        setSession({
          ...session,
          currentOrganizationId: updated.organizationId,
        });
      }
      startTransition(() => router.push(organizationPath(organization)));
    } catch (error) {
      setSelectedKey(null);
      toast.add({
        type: 'error',
        description: getErrorMessage(toApiError(error)),
      });
    } finally {
      setIsSaving(false);
    }
  }

  // ── Labels communs (résolus une seule fois) ─────────────────────
  const cardLabels: OrganizationCardLabels = {
    open: tDash('openOrganization'),
    country: tCard('country'),
    joined: tCard('joined'),
    sector: tCard('sector'),
    verification: tCard('verification'),
    activeMembers: tCard('activeMembers'),
    invitations: tCard('invitations'),
    fiscalYear: tCard('fiscalYear'),
    notifications: tCard('notifications'),
    legalName: tCard('legalName'),
    address: tCard('address'),
    email: tCard('email'),
    phone: tCard('phone'),
    website: tCard('website'),
    currency: tCard('currency'),
    openFiscalYears: tCard('openFiscalYears'),
    marketplace: tCard('marketplace'),
    publicProfile: tCard('publicProfile'),
    privateProfile: tCard('privateProfile'),
    suspendedMembers: tCard('suspendedMembers'),
    declarationReview: tCard('declarationReview'),
    fiscalStart: tCard('fiscalStart'),
    verifiedAt: tCard('verifiedAt'),
    required: tCard('required'),
    notRequired: tCard('notRequired'),
    statuses: {
      to_complete: tCard('statuses.toComplete'),
      in_verification: tCard('statuses.inVerification'),
      verified: tCard('statuses.verified'),
      to_correct: tCard('statuses.toCorrect'),
      suspended: tCard('statuses.suspended'),
    },
  };

  return (
    <div aria-busy={busy}>
      <ol className="relative">
        {groups.map((group, groupIndex) => {
          const RoleIcon = ROLE_ICONS[group.kind];
          const isLast = groupIndex === groups.length - 1;

          return (
            <li key={group.kind} className={cn('relative flex gap-4 sm:gap-5', !isLast && 'pb-8')}>
              {/* ── Timeline marker + ligne ─────────────────────── */}
              <div className="flex flex-col items-center">
                <span
                  className="bg-primary/10 text-primary ring-background flex size-9 shrink-0 items-center justify-center rounded-full ring-4 sm:size-10"
                  aria-hidden="true"
                >
                  <HugeiconsIcon icon={RoleIcon} className="size-4 sm:size-5" />
                </span>
                {!isLast && <span className="bg-border mt-2 w-px flex-1" aria-hidden="true" />}
              </div>

              {/* ── Contenu du groupe ───────────────────────────── */}
              <div className="min-w-0 flex-1">
                <div className="mb-3 flex items-center gap-2.5">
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

                <div
                  className={cn(
                    viewMode === 'grid'
                      ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3'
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
                          roleLabel={t(`roles.${organization.kind}`)}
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
  roleLabel,
  loadingLabel,
  labels,
}: {
  organization: MyOrganization;
  locale: string;
  viewMode: ViewMode;
  isBusy: boolean;
  isSelected: boolean;
  onSelect: () => void;
  roleLabel: string;
  loadingLabel: string;
  labels: OrganizationCardLabels;
}) {
  const details = organization.details;
  const overview = organization.overview;
  const statusLabel = details ? labels.statuses[details.verificationStatus] : null;
  const countryName =
    new Intl.DisplayNames([locale], { type: 'region' }).of(organization.countryCode) ??
    organization.countryCode;
  const joinedDate = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    new Date(organization.joinedAt),
  );
  const fiscalStart = details
    ? new Intl.DateTimeFormat(locale, { month: 'long' }).format(
        new Date(2000, details.fiscalYearStartMonth - 1, 1),
      )
    : null;
  const verifiedAt = details?.verifiedAt
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(details.verifiedAt))
    : null;

  return (
    <button
      type="button"
      disabled={isBusy}
      onClick={onSelect}
      aria-label={
        isBusy && isSelected ? loadingLabel : `${labels.open} ${organization.displayName}`
      }
      aria-busy={isBusy && isSelected}
      className={cn(
        'focus-visible:ring-ring group w-full text-left transition duration-200 focus-visible:outline-none focus-visible:ring-2',
        viewMode === 'grid'
          ? 'bg-card/55 hover:bg-card/90 ring-border/35 hover:ring-primary/20 rounded-xl p-3.5 ring-1 hover:-translate-y-0.5 hover:shadow-md sm:p-4'
          : 'hover:bg-muted/40 flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4',
        isBusy && 'cursor-wait opacity-60',
      )}
    >
      <div
        className={cn(
          'flex min-w-0 items-start',
          viewMode === 'grid' ? 'gap-3' : 'flex-1 items-center gap-3',
        )}
      >
        <OrganizationMark organization={organization} compact={viewMode === 'table'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-foreground line-clamp-1 text-sm font-semibold">
              {organization.displayName}
            </h3>
            {organization.roleCode && (
              <span className="text-muted-foreground bg-muted/70 rounded px-1.5 py-0.5 text-[10px]">
                {organization.roleCode}
              </span>
            )}
            {statusLabel && viewMode === 'grid' && (
              <span className="text-muted-foreground bg-muted/70 rounded-full px-2 py-0.5 text-[10px]">
                {statusLabel}
              </span>
            )}
          </div>
          <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
            <span>{roleLabel}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <HugeiconsIcon icon={Location01Icon} className="size-3" aria-hidden />
              {[details?.city, details?.region].filter(Boolean).join(', ') || countryName}
            </span>
          </p>
        </div>
        {viewMode === 'table' && (
          <span className="text-muted-foreground flex shrink-0 items-center gap-2 text-[11px]">
            {statusLabel && <span className="hidden sm:inline">{statusLabel}</span>}
            {isBusy && isSelected ? (
              <HugeiconsIcon
                icon={Loading03Icon}
                className="text-primary size-4 animate-spin"
                aria-hidden
              />
            ) : (
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            )}
          </span>
        )}
      </div>

      {viewMode === 'grid' && (
        <>
          {details?.legalName && details.legalName !== organization.displayName && (
            <p className="text-muted-foreground mt-2 truncate text-[11px]">{details.legalName}</p>
          )}
          {details?.shortDescription && (
            <p className="text-muted-foreground mt-2 line-clamp-2 text-[11px] leading-relaxed">
              {details.shortDescription}
            </p>
          )}

          <div className="border-border/50 text-muted-foreground mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t pt-3 text-[10px]">
            {details?.sector && (
              <MetaItem icon={Building03Icon} label={labels.sector} value={details.sector} />
            )}
            <MetaItem icon={Location01Icon} label={labels.country} value={countryName} />
            {details?.baseCurrency && (
              <MetaItem icon={Coins01Icon} label={labels.currency} value={details.baseCurrency} />
            )}
            <MetaItem icon={Calendar03Icon} label={labels.joined} value={joinedDate} />
          </div>

          {(details?.address ||
            details?.contactEmail ||
            details?.contactPhone ||
            details?.websiteUrl) && (
            <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px]">
              {details.address && (
                <MetaItem icon={Location01Icon} label={labels.address} value={details.address} />
              )}
              {details.contactEmail && (
                <MetaItem icon={Mail01Icon} label={labels.email} value={details.contactEmail} />
              )}
              {details.contactPhone && (
                <MetaItem icon={Call02Icon} label={labels.phone} value={details.contactPhone} />
              )}
              {details.websiteUrl && (
                <MetaItem icon={Globe02Icon} label={labels.website} value={details.websiteUrl} />
              )}
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
            {overview.members && (
              <>
                <OverviewValue
                  icon={UserMultiple02Icon}
                  label={labels.activeMembers}
                  value={overview.members.active}
                />
                <OverviewValue
                  icon={UserMultiple02Icon}
                  label={labels.suspendedMembers}
                  value={overview.members.suspended}
                />
              </>
            )}
            {overview.pendingInvitations && (
              <OverviewValue
                icon={UserGroupIcon}
                label={labels.invitations}
                value={overview.pendingInvitations.total}
              />
            )}
            {overview.fiscalYears?.current && (
              <OverviewValue
                icon={Clock01Icon}
                label={labels.fiscalYear}
                value={overview.fiscalYears.current.label}
              />
            )}
            {overview.fiscalYears && (
              <OverviewValue
                icon={Calendar03Icon}
                label={labels.openFiscalYears}
                value={overview.fiscalYears.open}
              />
            )}
            <OverviewValue
              icon={Notification01Icon}
              label={labels.notifications}
              value={overview.alerts.unreadNotificationsCount}
            />
            {details && (
              <OverviewValue
                icon={Store01Icon}
                label={labels.marketplace}
                value={details.isMarketplacePublic ? labels.publicProfile : labels.privateProfile}
              />
            )}
          </div>

          {details && (
            <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px]">
              <span>
                {labels.verification}: {statusLabel}
                {verifiedAt ? ` · ${labels.verifiedAt} ${verifiedAt}` : ''}
              </span>
              {fiscalStart && (
                <span>
                  {labels.fiscalStart}: {fiscalStart}
                </span>
              )}
              <span>
                {labels.declarationReview}:{' '}
                {details.requireDeclarationReview ? labels.required : labels.notRequired}
              </span>
            </div>
          )}

          <div className="mt-3 flex items-center justify-end">
            <span className="text-primary bg-primary/8 flex size-7 shrink-0 items-center justify-center rounded-full">
              {isBusy && isSelected ? (
                <HugeiconsIcon icon={Loading03Icon} className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              )}
            </span>
          </div>
        </>
      )}
    </button>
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

function MetaItem({ icon, label, value }: { icon: IconSvgElement; label: string; value: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <HugeiconsIcon icon={icon} className="size-3 shrink-0" aria-hidden />
      <span className="sr-only">{label}: </span>
      <span className="truncate">{value}</span>
    </span>
  );
}

function OverviewValue({
  icon,
  label,
  value,
}: {
  icon: IconSvgElement;
  label: string;
  value: string | number;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[10px]">
      <HugeiconsIcon icon={icon} className="text-primary size-3 shrink-0" aria-hidden />
      <span className="text-muted-foreground truncate">{label}</span>
      <span className="text-foreground ml-auto truncate font-medium tabular-nums">{value}</span>
    </span>
  );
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
