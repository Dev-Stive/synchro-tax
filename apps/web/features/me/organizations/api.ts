/**
 * Rôle : Fetch wrapper serveur authentifié pour `GET /v1/me/organizations`.
 * `serverRequest` transmet le cookie httpOnly depuis la requête entrante.
 *
 * Migration d'origine : 0024
 */

import { cache } from 'react';

import type { ListMyOrganizationsResponseDto, MyOrganizationItemDto } from '@workspace/contracts';

import type { Locale } from '@/i18n/routing';
import { serverRequest } from '@/lib/api/server';

export type MyOrganization = MyOrganizationItemDto;

export const listMyOrganizations = cache(async (locale?: Locale): Promise<MyOrganization[]> => {
  const data = await serverRequest<ListMyOrganizationsResponseDto>('/v1/me/organizations', {
    locale,
    redirectOn401: false,
  });
  return Array.isArray(data.items) ? data.items : [];
});
