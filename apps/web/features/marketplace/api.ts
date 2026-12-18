/**
 * Rôle : Fetch wrappers typés pour `/v1/marketplace/*`. Utilise
 * `next: { revalidate }` pour bénéficier du cache Next.js sur les routes
 * publiques (pas de cookie, donc réponses cacheables).
 *
 * Migration d'origine : 0024
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface PublicOrganization {
  id: string;
  slug: string;
  displayName: string;
  logoUrl: string | null;
  coverUrl: string | null;
  websiteUrl: string | null;
  shortDescription: string | null;
  longDescription: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  countryCode: string;
  region: string | null;
  city: string | null;
  theme: Record<string, unknown> | null;
  loginHeroText: string | null;
  loginBackgroundUrl: string | null;
  isFeatured: boolean;
  sortOrder: number;
  marketplacePublishedAt: string;
}

export interface ListMarketplaceResponse {
  items: PublicOrganization[];
  nextCursor: string | null;
}

export async function listMarketplace(
  params: {
    countryCode?: string;
    featured?: boolean;
    search?: string;
    cursor?: string;
    limit?: number;
  } = {},
): Promise<ListMarketplaceResponse> {
  const qs = new URLSearchParams();
  if (params.countryCode) qs.set('countryCode', params.countryCode);
  if (params.featured) qs.set('featured', 'true');
  if (params.search) qs.set('search', params.search);
  if (params.cursor) qs.set('cursor', params.cursor);
  if (params.limit) qs.set('limit', String(params.limit));

  const res = await fetch(`${API_URL}/v1/marketplace/organizations?${qs}`, {
    next: { revalidate: 30 },
  });
  if (!res.ok) throw new Error(`marketplace list: ${res.status}`);
  return res.json();
}

export async function getPublicOrganization(slug: string): Promise<PublicOrganization | null> {
  const res = await fetch(`${API_URL}/v1/marketplace/organizations/${slug}`, {
    next: { revalidate: 60 },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`marketplace get: ${res.status}`);
  return res.json();
}

/** API CRUD du catalogue marketplace, partagée avec les hooks client. */
export { marketplaceApi } from './api/index';
export type { MarketplaceApi } from './api/index';
