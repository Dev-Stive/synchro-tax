/**
 * Rôle : gérer la visibilité Marketplace de l'organisation. La publication
 * initiale passe par le dialogue guidé; la dépublication reste disponible ici.
 */

'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { OrganizationResponse } from '@workspace/contracts';

import { FormSubmitButton } from '@/components/form/form-submit-button';
import { MarketplaceActivationButton } from '@/components/marketplace/marketplace-activation-button';
import {
  getOrganization,
  unpublishOrganizationMarketplace,
} from '@/features/organizations/organizations/api';
import { toApiError } from '@/lib/api/errors';

export default function MarketplaceSettingsPage() {
  const t = useTranslations('organizations.marketplaceActivation');
  const { organizationId } = useParams<{ organizationId: string }>();
  const queryClient = useQueryClient();
  const queryKey = ['organizations', organizationId, 'settings'];
  const organizationQuery = useQuery({
    queryKey,
    queryFn: () => getOrganization(organizationId),
  });

  const publication = useMutation({
    mutationFn: () => unpublishOrganizationMarketplace(organizationId),
    onSuccess: (result) => {
      queryClient.setQueryData<OrganizationResponse>(queryKey, (current) =>
        current
          ? {
              ...current,
              slug: result.slug,
              isMarketplacePublic: result.isMarketplacePublic,
              isFeatured: result.isFeatured,
              sortOrder: result.sortOrder,
              marketplacePublishedAt: result.marketplacePublishedAt,
            }
          : current,
      );
    },
  });

  if (organizationQuery.isPending) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-10" role="status">
        Chargement des paramètres marketplace…
      </div>
    );
  }

  if (organizationQuery.error || !organizationQuery.data) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-10" role="alert">
        {organizationQuery.error
          ? toApiError(organizationQuery.error).detail
          : 'Organisation introuvable.'}
      </div>
    );
  }

  const organization = organizationQuery.data;
  const isPublished = organization.isMarketplacePublic;
  const mutationError = publication.error ? toApiError(publication.error).detail : null;

  return (
    <div className="container mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-bold">Marketplace</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        La curation éditoriale reste réservée à l’équipe plateforme.
      </p>

      {isPublished ? (
        <div className="space-y-5">
          <label className="block">
            <span className="text-sm font-medium">Slug public</span>
            <input
              type="text"
              value={organization.slug ?? ''}
              readOnly
              className="bg-muted/40 mt-1 w-full rounded-md border p-2"
            />
            <span className="text-muted-foreground mt-1 block text-xs">
              Dépubliez d’abord l’organisation pour modifier son slug.
            </span>
          </label>

          <dl className="grid grid-cols-2 gap-3 rounded-md border p-4 text-sm">
            <dt>Mise en avant</dt>
            <dd>{organization.isFeatured ? 'Oui' : 'Non'}</dd>
            <dt>Ordre de tri</dt>
            <dd>{organization.sortOrder}</dd>
          </dl>

          {mutationError && (
            <p className="text-error text-sm" role="alert">
              {mutationError}
            </p>
          )}
          <FormSubmitButton
            type="button"
            isPending={publication.isPending}
            pendingLabel="Mise à jour…"
            onClick={() => publication.mutate()}
            className="h-auto rounded-md px-4 py-2 text-sm"
          >
            Dépublier
          </FormSubmitButton>
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-dashed p-5">
          <p className="text-muted-foreground text-sm">{t('homeSetupDescription')}</p>
          <MarketplaceActivationButton organizationId={organizationId}>
            {t('openActivation')}
          </MarketplaceActivationButton>
        </div>
      )}
    </div>
  );
}
