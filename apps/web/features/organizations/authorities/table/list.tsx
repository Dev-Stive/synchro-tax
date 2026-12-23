'use client';

/**
 * Liste les rattachements d'une organisation en table ou en cartes.
 * La présentation est locale; le parent conserve la responsabilité du
 * chargement réseau et de l'ouverture des fiches.
 *
 * @module features/organizations/authorities/table/list
 */

import { useMemo, useState } from 'react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BankIcon,
  FingerprintScanIcon,
  Globe02Icon,
  GridViewIcon,
  TableIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';

import { DateDisplay } from '@/components/common/date-display';
import { ResolvedLogo } from '@/components/common/resolved-logo';
import { StatusBadge } from '@/components/common/status-badge';
import type { Locale } from '@/i18n/routing';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import { Skeleton } from '@workspace/ui/components/skeleton';

import { OrganizationAuthoritiesTable } from './table';
import type { OrganizationAuthoritiesTableProps, OrganizationAuthorityRow } from './types';

type AuthorityView = 'table' | 'cards';

/**
 * Affiche les administrations rattachées dans une vue choisie par
 * l'utilisateur, avec recherche locale sur leurs références associées.
 *
 * @param props Données de l'API et interaction de consultation.
 * @returns Recherche, sélecteur de vue et table ou grille de cartes.
 */
export function OrganizationAuthoritiesList({
  data,
  isLoading = false,
  onRowClick,
}: OrganizationAuthoritiesTableProps): React.JSX.Element {
  const t = useTranslations('admin.organizationAudits.authorities');
  const auditT = useTranslations('admin.organizationAudits');
  const [view, setView] = useState<AuthorityView>('cards');
  const [search, setSearch] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredData = useMemo(
    () =>
      normalizedSearch
        ? data.filter((authority) => matchesAuthority(authority, normalizedSearch))
        : data,
    [data, normalizedSearch],
  );
  const pageSize = 9;
  const pageCount = Math.max(1, Math.ceil(filteredData.length / pageSize));
  const activePageIndex = Math.min(pageIndex, pageCount - 1);
  const visibleData = filteredData.slice(
    activePageIndex * pageSize,
    (activePageIndex + 1) * pageSize,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value);
            setPageIndex(0);
          }}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          className="sm:max-w-sm"
        />
        <div className="flex items-center gap-2" role="group" aria-label={t('viewLabel')}>
          <Button
            type="button"
            variant={view === 'cards' ? 'secondary' : 'outline'}
            aria-pressed={view === 'cards'}
            onClick={() => setView('cards')}
            className="gap-2"
          >
            <HugeiconsIcon icon={GridViewIcon} className="size-4" aria-hidden />
            {t('views.cards')}
          </Button>
          <Button
            type="button"
            variant={view === 'table' ? 'secondary' : 'outline'}
            aria-pressed={view === 'table'}
            onClick={() => setView('table')}
            className="gap-2"
          >
            <HugeiconsIcon icon={TableIcon} className="size-4" aria-hidden />
            {t('views.table')}
          </Button>
        </div>
      </div>

      {isLoading && view === 'cards' ? (
        <AuthorityCardsSkeleton label={t('loading')} />
      ) : view === 'table' ? (
        <OrganizationAuthoritiesTable
          data={filteredData}
          isLoading={isLoading}
          onRowClick={onRowClick}
        />
      ) : filteredData.length === 0 ? (
        <div className="text-muted-foreground rounded-lg border border-dashed px-5 py-10 text-center text-sm">
          {data.length === 0 ? t('emptyDescription') : t('noSearchResults')}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleData.map((authority) => (
            <AuthorityCard
              key={authority.id}
              authority={authority}
              unavailable={auditT('unavailable')}
              onView={() => onRowClick?.(authority)}
            />
          ))}
        </div>
      )}
      {view === 'cards' && filteredData.length > pageSize ? (
        <nav aria-label={t('pagination.label')} className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={activePageIndex === 0}
            onClick={() => setPageIndex(activePageIndex - 1)}
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden />
            {t('pagination.previous')}
          </Button>
          <span className="text-muted-foreground text-sm">
            {t('pagination.page', { current: activePageIndex + 1, total: pageCount })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={activePageIndex + 1 >= pageCount}
            onClick={() => setPageIndex(activePageIndex + 1)}
          >
            {t('pagination.next')}
            <HugeiconsIcon icon={ArrowRight01Icon} className="size-4" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

/** Maintient la grille de cartes pendant le chargement initial des rattachements. */
function AuthorityCardsSkeleton({ label }: { label: string }): React.JSX.Element {
  return (
    <div
      role="status"
      aria-label={label}
      aria-busy="true"
      className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <article
          key={index}
          aria-hidden="true"
          className="flex min-w-0 flex-col rounded-xl border p-4"
        >
          <div className="flex items-start gap-3">
            <Skeleton className="h-10 w-24 shrink-0 rounded-sm" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="mt-4 space-y-3">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </div>
          <Skeleton className="mt-5 h-4 w-24" />
        </article>
      ))}
    </div>
  );
}

/**
 * Carte synthétique d'un rattachement, reliée à sa fiche complète par
 * l'action de consultation.
 */
function AuthorityCard({
  authority,
  unavailable,
  onView,
}: {
  authority: OrganizationAuthorityRow;
  unavailable: string;
  onView: () => void;
}): React.JSX.Element {
  const t = useTranslations('admin.organizationAudits.authorities');
  const locale = useLocale() as Locale;
  const reference = authority.authority;

  return (
    <article className="bg-card flex min-w-0 flex-col rounded-xl border p-4 shadow-sm">
      <header className="flex min-w-0 items-start gap-3">
        <ResolvedLogo
          src={reference.logoUrl}
          alt=""
          className="h-10 max-w-36"
          layout="intrinsic"
          fallback={<HugeiconsIcon icon={BankIcon} className="size-5" aria-hidden />}
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold" title={reference.name}>
            {reference.name}
          </h3>
          <p className="text-muted-foreground truncate font-mono text-xs">
            {reference.code} · {reference.countryCode}
          </p>
        </div>
        {authority.isPrimary ? <Badge className="shrink-0">{t('primary')}</Badge> : null}
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="gap-1.5">
          <HugeiconsIcon icon={Globe02Icon} className="size-3.5" aria-hidden />
          {t(`kinds.${reference.kind}`)}
        </Badge>
        <StatusBadge status={authority.status} />
      </div>

      <dl className="mt-4 grid gap-3 text-sm">
        <div className="min-w-0">
          <dt className="text-muted-foreground text-xs">{t('columns.centre')}</dt>
          <dd className="mt-1 truncate font-medium">{authority.centre?.name ?? t('noCentre')}</dd>
          {authority.centre && (
            <dd className="text-muted-foreground truncate text-xs">
              {[authority.centre.code, authority.centre.city].filter(Boolean).join(' · ')}
            </dd>
          )}
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="inline-flex items-center gap-1.5">
            <HugeiconsIcon
              icon={FingerprintScanIcon}
              className="text-muted-foreground size-4"
              aria-hidden
            />
            <span>{t('identifierCount', { count: authority.identifiers.length })}</span>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <HugeiconsIcon
              icon={Globe02Icon}
              className="text-muted-foreground size-4"
              aria-hidden
            />
            <span>{t('regimeCount', { count: authority.regimeAssignments.length })}</span>
          </div>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">{t('columns.registeredAt')}</dt>
          <dd className="mt-1">
            {authority.registeredAt ? (
              <DateDisplay value={authority.registeredAt} locale={locale} variant="short" />
            ) : (
              unavailable
            )}
          </dd>
        </div>
      </dl>

      <footer className="mt-auto border-t pt-3">
        <Button type="button" variant="link" className="h-auto p-0" onClick={onView}>
          {t('viewDetails')}
          <HugeiconsIcon icon={ArrowRight01Icon} className="ml-1 size-4" aria-hidden />
        </Button>
      </footer>
    </article>
  );
}

/** Recherche dans les champs de rattachement et les données associées. */
function matchesAuthority(authority: OrganizationAuthorityRow, query: string): boolean {
  const searchableValues = [
    authority.authority.name,
    authority.authority.code,
    authority.authority.countryCode,
    authority.authority.kind,
    authority.centre?.name,
    authority.centre?.code,
    authority.centre?.city,
    ...authority.identifiers.flatMap((identifier) => [identifier.schemeCode, identifier.value]),
    ...authority.regimeAssignments.map(({ regime }) => `${regime.label} ${regime.code}`),
  ];

  return searchableValues.some((value) => value?.toLocaleLowerCase().includes(query));
}
