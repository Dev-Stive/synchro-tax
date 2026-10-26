/**
 * Rôle : Fetch wrapper authentifié pour `GET /v1/me/organizations`.
 * Utilise `credentials: 'include'` (cookie httpOnly de session).
 *
 * Migration d'origine : 0024
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export type MyOrganizationKind = 'staff' | 'customer' | 'supplier';

export interface MyOrganization {
  id: string;
  slug: string | null;
  displayName: string;
  logoUrl: string | null;
  countryCode: string;
  kind: MyOrganizationKind;
  status: string;
  joinedAt: string;
  roleCode: string | null;
}

export async function listMyOrganizations(): Promise<MyOrganization[]> {
  const res = await fetch(`${API_URL}/v1/me/organizations`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (res.status === 401) return [];
  if (!res.ok) throw new Error(`me/organizations: ${res.status}`);
  const data = (await res.json()) as { items: MyOrganization[] };
  return data.items;
}
