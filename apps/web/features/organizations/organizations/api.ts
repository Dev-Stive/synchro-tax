/**
 * Rôle : Appels API pour `organizations` : liste, détail, création, modification, suppression.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : organizations
 *
 * À implémenter :
 *   - export async function listOrganizations()
 *   - export async function getOrganizations(id: string)
 *   - export async function updateOrganizations(id, dto)
 *   - export async function deleteOrganizations(id)
 *
 * À respecter :
 *   - Utiliser fetch typé depuis lib/api/client.ts.
 *   - Jamais de logique métier ici — seulement appels HTTP.
 *   - `createOrganization` est déjà implémentée pour l'onboarding.
 *
 * Migrations d'origine : 0003_organizations_access
 */
// api — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

import type {
  CreateOrganizationRequest,
  CreateOrganizationResponse,
  MarketplacePublicationStateDto,
  OrganizationResponse,
  PublishMarketplaceRequest,
  UnpublishMarketplaceRequest,
  UpdateOrganizationBrandingRequest,
} from '@workspace/contracts';

import { http } from '@/lib/api/client';
import { createUploadFileFn } from '@/features/uploads/api/api';
import type { UploadFileFn } from '@/components/form/file-uploader';

/** Crée l'organisation initiale de l'utilisateur connecté. */
export function createOrganization(
  input: CreateOrganizationRequest,
  idempotencyKey: string,
): Promise<CreateOrganizationResponse> {
  return http.post<CreateOrganizationResponse>('/v1/organizations', input, {
    idempotencyKey,
    timeoutMs: 60_000,
  });
}

/** Charge l'organisation et l'ensemble de ses préférences actuelles. */
export function getOrganization(organizationId: string): Promise<OrganizationResponse> {
  return http.get<OrganizationResponse>(`/v1/organizations/${encodeURIComponent(organizationId)}`);
}

/** Met à jour les champs de personnalisation via l'unique endpoint métier existant. */
export function updateOrganizationCustomization(
  organizationId: string,
  body: UpdateOrganizationBrandingRequest,
): Promise<OrganizationResponse> {
  return http.patch<OrganizationResponse>(
    `/v1/organizations/${encodeURIComponent(organizationId)}/branding`,
    body,
  );
}

/** Publie l'organisation avec le slug final validé par le serveur. */
export function publishOrganizationMarketplace(
  organizationId: string,
  body: PublishMarketplaceRequest,
): Promise<MarketplacePublicationStateDto> {
  return http.post<MarketplacePublicationStateDto>(
    `/v1/organizations/${encodeURIComponent(organizationId)}/publish`,
    body,
  );
}

/** Dépublie l'organisation sans supprimer ni libérer son slug. */
export function unpublishOrganizationMarketplace(
  organizationId: string,
  body: UnpublishMarketplaceRequest = {},
): Promise<MarketplacePublicationStateDto> {
  return http.post<MarketplacePublicationStateDto>(
    `/v1/organizations/${encodeURIComponent(organizationId)}/unpublish`,
    body,
  );
}

/** Supprime une image temporaire appartenant à l'utilisateur courant. */
export function deleteOrganizationAsset(id: string): Promise<void> {
  return http.delete<void>(`/v1/organizations/assets/${encodeURIComponent(id)}`);
}

const createOrganizationAsset = createUploadFileFn({
  replace: false,
  path: () => '/v1/organizations/assets',
});

/**
 * Téléverse une image d'organisation sous un nouvel identifiant puis retire
 * l'image précédente. Les URLs Supabase étant fortement mises en cache, ne
 * jamais réutiliser l'identifiant précédent pour un contenu différent.
 *
 * L'ancienne image reste intacte si le nouvel envoi échoue. Si sa suppression
 * échoue après le nouvel envoi, le nouveau fichier est supprimé avant de
 * remonter l'erreur; les deux erreurs sont conservées si ce nettoyage échoue.
 */
export const uploadOrganizationAsset: UploadFileFn = async (file, options) => {
  const previousAssetId = options.uploadId;
  const { onUploaded, onUploadRollback, ...uploadOptions } = options;
  const uploaded = await createOrganizationAsset(file, {
    ...uploadOptions,
    uploadId: undefined,
  });

  try {
    await onUploaded?.(uploaded);
  } catch (persistError) {
    try {
      await deleteOrganizationAsset(uploaded.id);
    } catch (cleanupError) {
      throw new AggregateError(
        [persistError, cleanupError],
        'Le nouvel asset n’a pas pu être persisté ni nettoyé après son téléversement.',
        { cause: cleanupError },
      );
    }

    throw new Error('Le nouvel asset n’a pas pu être enregistré dans le brouillon.', {
      cause: persistError,
    });
  }

  if (!previousAssetId) return uploaded;

  try {
    await deleteOrganizationAsset(previousAssetId);
  } catch (deletePreviousError) {
    const cleanupErrors: unknown[] = [deletePreviousError];
    try {
      await deleteOrganizationAsset(uploaded.id);
    } catch (deleteNewError) {
      cleanupErrors.push(deleteNewError);
    }
    try {
      await onUploadRollback?.();
    } catch (rollbackError) {
      cleanupErrors.push(rollbackError);
    }

    if (cleanupErrors.length > 1) {
      throw new AggregateError(
        cleanupErrors,
        'Le remplacement a échoué et son nettoyage local ou distant est incomplet.',
        { cause: deletePreviousError },
      );
    }
    throw new Error(
      'La nouvelle image a été téléversée, mais l’image précédente n’a pas pu être supprimée. Le remplacement a été annulé.',
      { cause: deletePreviousError },
    );
  }

  return uploaded;
};
