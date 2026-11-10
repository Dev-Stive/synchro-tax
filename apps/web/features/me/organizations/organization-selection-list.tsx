'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';

import { Loading03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { useRouter } from '@/i18n/navigation';
import type { MyOrganization } from '@/features/me/organizations/api';

function routeFor(org: MyOrganization): string {
  if (org.kind === 'staff') return `/o/${org.id}/dashboard`;
  return `/portal/${org.slug ?? ''}`;
}

export function OrganizationSelectionList({ organizations }: { organizations: MyOrganization[] }) {
  const router = useRouter();
  const t = useTranslations('organizations');
  const [isPending, startTransition] = useTransition();
  const [selectedOrganizationKey, setSelectedOrganizationKey] = useState<string | null>(null);

  const selectedOrganization = organizations.find(
    (organization) => `${organization.id}-${organization.kind}` === selectedOrganizationKey,
  );

  function selectOrganization(organization: MyOrganization) {
    setSelectedOrganizationKey(`${organization.id}-${organization.kind}`);
    startTransition(() => {
      router.push(routeFor(organization));
    });
  }

  return (
    <div aria-busy={isPending}>
      <div className="grid gap-3 sm:grid-cols-2">
        {organizations.map((organization) => {
          const isSelected = `${organization.id}-${organization.kind}` === selectedOrganizationKey;
          return (
            <button
              key={`${organization.id}-${organization.kind}`}
              type="button"
              disabled={isPending}
              onClick={() => selectOrganization(organization)}
              className="hover:bg-muted flex items-center gap-3 rounded-lg border p-4 text-left disabled:cursor-wait disabled:opacity-70"
              aria-busy={isPending && isSelected}
            >
              {organization.logoUrl && (
                <img src={organization.logoUrl} alt="" className="h-10 w-10" />
              )}
              <span className="flex-1">
                <span className="block font-semibold">{organization.displayName}</span>
                <span className="text-muted-foreground block text-xs">
                  {organization.kind === 'staff'
                    ? `${t('roles.staff')}${organization.roleCode ? ` — ${organization.roleCode}` : ''}`
                    : organization.kind === 'customer'
                      ? t('roles.customer')
                      : t('roles.supplier')}
                </span>
              </span>
              {isPending && isSelected && (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  className="text-primary size-5 animate-spin"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
      {isPending && selectedOrganization && (
        <p
          role="status"
          aria-live="polite"
          className="text-muted-foreground mt-4 flex items-center gap-2 text-sm"
        >
          <HugeiconsIcon
            icon={Loading03Icon}
            className="text-primary size-4 animate-spin"
            aria-hidden="true"
          />
          {t('loadingOrganization', { organization: selectedOrganization.displayName })}
        </p>
      )}
    </div>
  );
}
