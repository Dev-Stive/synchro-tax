/**
 * Rôle : Expose des helpers de navigation **localisés** qui préservent
 * automatiquement la locale courante dans l'URL.
 *
 * Dépend de :
 *   - `next-intl/navigation` (createNavigation)
 *   - `./routing` (routing)
 *
 * À respecter :
 *   - `Link` : `<Link href="/dashboard">` → `/fr/dashboard` (locale
 *     courante détectée automatiquement).
 *   - `useRouter().push('/login')` → navigue vers `/fr/login`.
 *   - `redirect('/login')` (Server Action / Server Component) →
 *     redirige vers `/{locale}/login`.
 *   - Ne **jamais** utiliser `next/link` ou `next/navigation` directement
 *     dans du code qui doit rester localisé — sinon l'URL perd sa locale.
 *   - `getPathname({ href, locale })` permet de calculer une URL absolue
 *     pour une locale donnée (utile pour les liens de switch de langue).
 */

import { createNavigation } from 'next-intl/navigation';

import { routing } from './routing';

/**
 * Helpers de navigation localisés, à importer partout dans l'application :
 *
 * ```ts
 * import { Link, useRouter, usePathname, redirect } from '@/i18n/navigation';
 * ```
 *
 * ⚠️ Ne PAS importer `Link` depuis `next/link` ni `useRouter` depuis
 * `next/navigation` si la cible doit rester dans la locale courante.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
