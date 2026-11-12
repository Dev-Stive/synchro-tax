/**
 * Rôle : publier ou dépublier l'organisation sur la marketplace. Le slug
 * est modifiable par l'organisation; la mise en avant et le tri restent
 * contrôlés par la plateforme.
 */

'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';

import type { OrganizationResponse } from '@workspace/contracts';

import { FormSubmitButton } from '@/components/form/form-submit-button';
import {
  getOrganization,
  publishOrganizationMarketplace,
  unpublishOrganizationMarketplace,
} from '@/features/organizations/organizations/api';
import { toApiError } from '@/lib/api/errors';

export default function MarketplaceSettingsPage() {
  const { organizationId } = useParams<{ organizationId: string }>();
  const queryClient = useQueryClient();
  const queryKey = ['organizations', organizationId, 'settings'];
  const organizationQuery = useQuery({
    queryKey,
    queryFn: () => getOrganization(organizationId),
  });
  const [slugInput, setSlugInput] = useState<string | null>(null);

  const publication = useMutation({
    mutationFn: () => {
      const organization = organizationQuery.data;
      if (!organization) throw new Error('Organisation non chargée.');
      return organization.isMarketplacePublic
        ? unpublishOrganizationMarketplace(organizationId)
        : publishOrganizationMarketplace(organizationId, {
            slug: (slugInput ?? organization.slug ?? '').trim(),
          });
    },
    onSuccess: (result) => {
      setSlugInput(result.slug ?? '');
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

      <form
        onSubmit={(event) => {
          event.preventDefault();
          publication.mutate();
        }}
        className="space-y-5"
      >
        <label className="block">
          <span className="text-sm font-medium">Slug public</span>
          <input
            type="text"
            value={slugInput ?? organization.slug ?? ''}
            onChange={(event) => setSlugInput(event.target.value)}
            disabled={isPublished || publication.isPending}
            required={!isPublished}
            minLength={3}
            maxLength={62}
            pattern="[a-z0-9][a-z0-9-]*[a-z0-9]"
            className="mt-1 w-full rounded-md border p-2 disabled:opacity-70"
            placeholder="acme-cm"
          />
          {isPublished && (
            <span className="text-muted-foreground mt-1 block text-xs">
              Dépubliez d’abord l’organisation pour modifier son slug.
            </span>
          )}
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
          type="submit"
          isPending={publication.isPending}
          pendingLabel="Mise à jour…"
          className="h-auto rounded-md px-4 py-2 text-sm"
        >
          {isPublished ? 'Dépublier' : 'Publier'}
        </FormSubmitButton>
      </form>
    </div>
  );
}
