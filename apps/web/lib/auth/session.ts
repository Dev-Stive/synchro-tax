/**
 * Rôle : Charger la session courante (user + permissions + organisations) depuis l'API via le cookie. Utilisé par les Server Components.
 *
 * Dépend de :
 *   - apps/web/lib/api/server.ts
 *
 * À implémenter :
 *   - export async function getSession(): Promise<Session | null>
 *   - export async function requireSession(): Promise<Session>
 *   - export async function getPermissions(): Promise<Set<string>>
 *
 * À respecter :
 *   - Mise en cache : React cache() — 1 appel par requête HTTP.
 *   - requireSession() redirige vers /fr/login si null.
 */
/**
 * Chargement de la session courante.
 *
 * Utilise serverFetch (client serveur) et React cache() pour dédupliquer
 * les appels dans une même requête HTTP.
 *
 * requireSession() redirige vers /fr/login si non authentifié.
 */

import { cache } from 'react';
import { redirect } from 'next/navigation';

import { serverFetch } from '@/lib/api/server';

export interface SessionUser {
  id: string;
  email: string | null;
  phone_e164: string | null;
  full_name: string;
  locale: string;
  status: string;
  mfa_enabled: boolean;
}

export interface SessionOrganization {
  id: string;
  legal_name: string;
  trade_name: string | null;
  verification_status: string;
  role_codes: string[];
}

export interface Session {
  user: SessionUser;
  organizations: SessionOrganization[];
  permissions: string[];
}

/**
 * Charge la session courante (mise en cache React).
 *
 * @param locale Locale pour la redirection 401
 * @returns Session ou null si non authentifié
 */
export const getSession = cache(async (locale = 'fr'): Promise<Session | null> => {
  try {
    return await serverFetch<Session>('/v1/me', {
      locale,
      redirectOn401: false,
    });
  } catch {
    return null;
  }
});

/**
 * Exige une session valide (redirige sinon).
 *
 * @param locale Locale pour la redirection
 * @returns Session
 */
export async function requireSession(locale = 'fr'): Promise<Session> {
  const s = await getSession(locale);
  if (!s) {
    redirect(`/${locale}/login`);
  }
  return s;
}

/**
 * Retourne l'ensemble des permissions effectives.
 */
export async function getPermissions(locale = 'fr'): Promise<Set<string>> {
  const s = await getSession(locale);
  return new Set(s?.permissions ?? []);
}
