/**
 * Rôle : Fetch wrappers pour l'édition du branding d'une organisation.
 *
 * Migration d'origine : 0024
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface BrandingPatch {
  slug?: string;
  logoUrl?: string | null;
  coverUrl?: string | null;
  websiteUrl?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  shortDescription?: string | null;
  longDescription?: string | null;
  theme?: {
    primaryColor?: string;
    secondaryColor?: string;
    accentColor?: string;
    fontFamily?: 'inter' | 'manrope' | 'geist' | 'system-ui';
    borderRadius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  } | null;
  loginHeroText?: string | null;
  loginBackgroundUrl?: string | null;
}

export async function updateBranding(organizationId: string, patch: BrandingPatch): Promise<void> {
  const res = await fetch(`${API_URL}/v1/organizations/${organizationId}/branding`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`branding update: ${res.status}`);
}

export async function publishMarketplace(
  organizationId: string,
  body: { publish: boolean; isFeatured?: boolean; sortOrder?: number },
): Promise<void> {
  const res = await fetch(`${API_URL}/v1/organizations/${organizationId}/marketplace/publish`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`marketplace publish: ${res.status}`);
}
