/**
 * Rôle : **Chargement de la session courante** (utilisateur + organisations)
 * et **des permissions effectives** par organisation — depuis l'API
 * NestJS via le cookie httpOnly `guc_session`. Utilisé par les **Server
 * Components**, **Server Actions** et le **proxy** (protection des
 * routes authentifiées).
 *
 * 3 exports principaux :
 *
 *   1. **`getSession(locale?)`** — charge `user` + `organizations` +
 *      expiration de la session courante en parallèle via `/v1/me`,
 *      `/v1/me/organizations` et `/v1/me/sessions`. **Cached** par
 *      requête (`React.cache`) — les composants qui l'appellent
 *      partagent ces 3 HTTP calls.
 *
 *   2. **`requireSession(locale?)`** — idem mais **redirige** vers
 *      `authPaths.login` si la session est nulle (401/403). À utiliser
 *      dans les layouts/pages qui exigent une session valide.
 *
 *   3. **`getOrgPermissions(orgId, locale?)`** — charge les permissions
 *      effectives pour une organisation donnée via
 *      `/v1/me/permissions?organizationId=X`. **Cached** par
 *      `(orgId, locale)` — fail-closed sur 401/403 (retourne un Set vide).
 *
 * ⚠️ **Ne PAS remplacer `getSession` par une lecture directe du cookie** —
 *    le cookie `guc_session` est `httpOnly` (invisible en JS) et contient
 *    un token opaque. La source de vérité est `/v1/me` (le backend valide
 *    la session + retourne les données utilisateur). Une lecture cookie
 *    sans vérification backend créerait une **faille d'authentification
 *    silencieuse** (cookie forgé = accès accordé).
 *
 * ⚠️ **Comportement sur erreurs** :
 *      - `401` / `403` → `getSession` retourne `null` ; `requireSession`
 *        redirige vers `/{locale}/login` ;
 *      - `500` / `502` / `503` / `504` / network / timeout → **re-throw**
 *        → capturé par `app/[locale]/(app)/error.tsx` (message générique
 *        « Service indisponible »). Ne PAS masquer ces erreurs en `null`
 *        (sinon l'utilisateur verrait « non connecté » alors que le
 *        serveur est down — confusion + boucle de login).
 *
 * ⚠️ **`redirect()` throw `NEXT_REDIRECT`** — dans `requireSession` et
 *    `requireOrganization`, l'appel à `redirect()` propage un cas spécial
 *    Next.js. Les callers NE DOIVENT PAS catcher ces erreurs dans un
 *    `try/catch` générique (sinon la redirection serait avalée). Voir
 *    `isNextControlFlowError` de `@/lib/api/errors`.
 *
 * ⚠️ **`React.cache()` — par requête HTTP** — la déduplication est
 *    scope-render-tree. Deux composants qui appellent `getSession(locale)`
 *    avec la MÊME locale partagent la même promesse. Deux locales
 *    différentes = 2 cache entries (mais c'est rare — la locale vient
 *    toujours de `params.locale`).
 *
 * ⚠️ **Types contractuels** — `MeControllerProfileResponse` (= `UserResponse`),
 *    `MyOrganizationsControllerListResponse` (= `ListMyOrganizationsResponseDto`),
 *    `MePermissionsControllerMyPermissionsResponse` (= `MyPermissionsResponseDto`)
 *    et `SessionResponseDto` sont importés de `@workspace/contracts`.
 *    Aucun type dupliqué à la main.
 *
 * ⚠️ **Filtrage runtime des permissions** — `getOrgPermissions` filtre
 *    les codes reçus via `isPermission()` (constant catalog). Un code
 *    inconnu (backend en avance sur le frontend) est **silencieusement
 *    ignoré** — pas de crash, mais la permission sera absente du Set
 *    jusqu'à ce que le frontend regénère ses constantes. Documenté
 *    comme limitation V1.
 *
 * Dépend de :
 *   - `react` (`cache`)
 *   - `next/navigation` (`redirect`)
 *   - `next-intl` (`hasLocale`)
 *   - `@workspace/contracts` (types de réponse API)
 *   - `@/i18n/routing` (`routing`, `Locale`)
 *   - `@/lib/api/server` (`serverRequest`)
 *   - `@/lib/api/errors` (`isApiError`)
 *   - `@/lib/constants/routes` (`authPaths`, `mePaths`)
 *   - `@/lib/constants/permissions` (`isPermission`, `PermissionCode`)
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/layout.tsx` — `requireSession(locale)`
 *   - `app/[locale]/(app)/o/[organizationId]/layout.tsx` —
 *     `requireOrganization(orgId, locale)` + `getOrgPermissions(orgId, locale)`
 *   - `app/[locale]/(app)/me/page.tsx` — `requireSession(locale)`
 *   - `app/[locale]/(auth)/login/page.tsx` — `getSession(locale)` pour
 *     rediriger les users déjà connectés vers `/me/organizations`
 *   - `providers/auth-provider.tsx` — fallback client (Context initialisé
 *     côté serveur, réutilisable côté client)
 *   - `lib/auth/permissions.ts` — `hasOrgPermission()` (via `getOrgPermissions`)
 *   - `proxy.ts` — protection des routes authentifiées (via `getSession`)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions)
 *   - `0011_row_level_security` (permissions + access_grants)
 *   - `0024_organization_marketplace` (`/v1/me/organizations`)
 */

import { hasLocale } from 'next-intl';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import type {
  MeControllerProfileResponse,
  MePermissionsControllerMyPermissionsResponse,
  MyOrganizationItemDto,
  MyOrganizationsControllerListResponse,
  SessionResponseDto,
} from '@workspace/contracts';

import { routing, type Locale } from '@/i18n/routing';
import { isApiError } from '@/lib/api/errors';
import { serverRequest } from '@/lib/api/server';
import { isPermission, type PermissionCode } from '@/lib/constants/permissions';
import { authPaths, mePaths } from '@/lib/constants/routes';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Utilisateur authentifié — projection publique du profil backend.
 *
 * ⚠️ **Alias de `MeControllerProfileResponse`** (= `UserResponse`) —
 *    aucune duplication de type. Toute évolution backend (nouveau
 *    champ) est propagée automatiquement après `pnpm contracts:all`.
 *
 * ⚠️ **Pas de `password_hash` ni de `token`** — le contrat OpenAPI
 *    n'expose que les champs publics.
 */
export type SessionUser = MeControllerProfileResponse;

/**
 * Organisation accessible par l'utilisateur (staff, client ou fournisseur).
 *
 * ⚠️ **Un user peut avoir 2 entrées pour la même org** (`kind=staff` +
 *    `kind=customer`). Utiliser `(id, kind)` comme clé de liste, PAS
 *    seulement `id`.
 *
 * ⚠️ **Alias de `MyOrganizationItemDto`** — champ `kind` exposé
 *    (`staff` | `customer` | `supplier`) pour router vers la bonne
 *    interface (`/o/:id/dashboard` vs `/portal/:slug`).
 */
export type SessionOrganization = MyOrganizationItemDto;

/**
 * Session composite — utilisateur + organisations accessibles.
 *
 * ⚠️ **Ne contient PAS les permissions** — elles sont par-organisation
 *    et chargées séparément via `getOrgPermissions(orgId, locale)`
 *    (cache par org). Inclure les permissions dans la session
 *    chargerait inutilement TOUTES les permissions de TOUTES les orgs
 *    à chaque page.
 */
export interface Session {
  user: SessionUser;
  organizations: SessionOrganization[];
  /**
   * Date d'expiration ISO 8601 du cookie `guc_session`.
   * Consommée par `use-refresh.ts` (`scheduleRefresh(session.expiresAt)`).
   *
   * ⚠️ **Source** — `expiresAt` de la session marquée `isCurrent: true`
   *    dans `GET /v1/me/sessions`. Le cookie `guc_session` est opaque et
   *    ne permet pas de lire cette valeur directement.
   */
  expiresAt: string;
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Normalise une locale brute (`string | undefined`) vers `Locale` via
 * `hasLocale()` (type guard next-intl).
 *
 * ⚠️ **Pourquoi `hasLocale` et pas `LOCALES` de config** — le routing
 *    next-intl est la SEULE source de vérité pour ce qui est routable.
 *    `LOCALES` de config peut inclure des locales présentes en DB mais
 *    absentes du routing (`sg`) → path `/{sg}/login` 404.
 *
 * @param raw - Locale brute (typiquement `params.locale`).
 * @returns Locale valide ou `routing.defaultLocale`.
 */
function normalizeLocale(raw: string | undefined): Locale {
  return hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
}

// ════════════════════════════════════════════════════════════════════════════
// SESSION LOADER
// ════════════════════════════════════════════════════════════════════════════

/**
 * Charge la session (user + organizations) — **cached par requête**.
 *
 * Le `React.cache()` déduplique les appels dans le même arbre de rendu
 * Server Component. Deux composants qui appellent `getSession('fr')`
 * partagent la même promesse → 1 seul `Promise.all([...])` (3 HTTP
 * calls au backend, pas 6).
 *
 * @param locale - Locale d'affichage (pour la redirection interne sur
 *                 401 — mais ici `redirectOn401: false`, donc pas de
 *                 redirection).
 * @returns `Session` si authentifié, `null` si 401/403.
 *
 * @throws `ApiError` sur erreurs réseau / 5xx — **propagé** au caller
 *         (error boundary Next.js affiche `error.tsx`).
 */
const _loadSession = cache(async (locale: Locale): Promise<Session | null> => {
  try {
    // ⚠️ 3 appels en parallèle — le cache React partage le résultat
    // entre Server Components appelant `getSession()` dans ce rendu.
    const [user, orgsRes, sessions] = await Promise.all([
      serverRequest<MeControllerProfileResponse>('/v1/me', {
        locale,
        redirectOn401: false, // ← on gère nous-mêmes (return null)
      }),
      serverRequest<MyOrganizationsControllerListResponse>('/v1/me/organizations', {
        locale,
        redirectOn401: false,
      }),
      serverRequest<SessionResponseDto[]>('/v1/me/sessions', {
        locale,
        redirectOn401: false,
      }),
    ]);

    // ⚠️ `orgsRes.items` typé requis par contrat, mais on défend
    // avec `?? []` (API malformée = pas de crash).
    const organizations = Array.isArray(orgsRes.items) ? orgsRes.items : [];
    const current = sessions.find((session) => session.isCurrent);
    // ⚠️ Fallback 24h demandé pour se remettre d'une réponse backend
    //    incohérente. Normalement, SessionGuard + listForUser()
    //    garantissent la présence de la session courante.
    const expiresAt =
      current?.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    return { user, organizations, expiresAt };
  } catch (err) {
    // 401/403 → null (auth). Le caller (requireSession) redirigera.
    if (isApiError(err) && (err.status === 401 || err.status === 403)) {
      return null;
    }
    // Réseau / 5xx → propage. Ne PAS masquer (sinon l'user voit
    // "non connecté" quand le serveur est down).
    throw err;
  }
});

/**
 * Charge la session courante (user + organizations) — **cached**.
 *
 * ⚠️ **Cached par (locale)** — 2 appels `getSession('fr')` et
 *    `getSession('en')` = 2 cache entries → 2 × 3 HTTP calls. Rare
 *    en pratique (la locale vient de `params.locale`).
 *
 * @param locale - Locale d'affichage. Défaut : `routing.defaultLocale`
 *                 si absent/invalide.
 * @returns `Session` ou `null` si 401/403.
 *
 * @throws `ApiError` sur réseau / 5xx.
 *
 * @example Server Component — charger le profil
 *   ```tsx
 *   export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
 *     const { locale } = await params;
 *     const session = await getSession(locale);
 *     if (!session) return <GuestView />;
 *     return <ProfileView user={session.user} />;
 *   }
 *   ```
 */
export function getSession(locale?: string): Promise<Session | null> {
  return _loadSession(normalizeLocale(locale));
}

/**
 * Exige une session valide — **redirige vers `/login`** si nulle.
 *
 * ⚠️ **`redirect()` throw `NEXT_REDIRECT`** — ne PAS catcher dans un
 *    `try/catch` générique (sinon la redirection est avalée). Voir
 *    `isNextControlFlowError`.
 *
 * ⚠️ **`getSession` peut throw sur réseau / 5xx** — dans ce cas, la
 *    redirection n'est PAS exécutée (l'erreur propage avant). Le
 *    caller verra `error.tsx` (mieux qu'un redirect trompeur).
 *
 * @param locale - Locale pour la redirection. Défaut : `routing.defaultLocale`.
 * @returns `Session` garantie non-nulle.
 *
 * @throws `NEXT_REDIRECT` si 401/403 → redirige vers `/{locale}/login`.
 * @throws `ApiError` sur réseau / 5xx.
 */
export async function requireSession(locale?: string): Promise<Session> {
  const l = normalizeLocale(locale);
  const session = await getSession(l);
  if (!session) {
    redirect(`/${l}${authPaths.login}`);
  }
  return session;
}

// ════════════════════════════════════════════════════════════════════════════
// ORGANISATION GUARD
// ════════════════════════════════════════════════════════════════════════════

/**
 * Exige une session valide **ET** l'accès à une organisation — redirige
 * sinon.
 *
 * ⚠️ **Usage** — pour `app/[locale]/(app)/o/[organizationId]/layout.tsx`.
 *    Empêche un user d'accéder à une org dont il n'est pas membre (via
 *    URL forgée) avant même que les pages enfants ne tentent un fetch
 *    → 403 backend remonté comme erreur UI (au lieu d'un 404 propre).
 *
 * ⚠️ **Vérifie `session.organizations.find(o => o.id === orgId)`** —
 *    le user doit avoir AU MOINS une entrée (staff, customer OU
 *    supplier) pour l'org. Le typage des pages enfants (staff-only
 *    vs customer-only) est géré par `getOrgPermissions` / guards
 *    spécifiques.
 *
 * @param organizationId - UUID de l'organisation ciblée.
 * @param locale - Locale pour les redirections. Défaut : `routing.defaultLocale`.
 * @returns `{ session, organization }` — garantis non-null.
 *
 * @throws `NEXT_REDIRECT` :
 *   - vers `/{locale}/login` si 401/403 (via `requireSession`) ;
 *   - vers `/{locale}/me/organizations` si l'org n'est pas accessible.
 * @throws `ApiError` sur réseau / 5xx.
 */
export async function requireOrganization(
  organizationId: string,
  locale?: string,
): Promise<{ session: Session; organization: SessionOrganization }> {
  const session = await requireSession(locale);
  const organization = session.organizations.find((o) => o.id === organizationId);

  if (!organization) {
    const l = normalizeLocale(locale);
    redirect(`/${l}${mePaths.organizations}`);
  }

  return { session, organization };
}

// ════════════════════════════════════════════════════════════════════════════
// PERMISSIONS PAR ORGANISATION
// ════════════════════════════════════════════════════════════════════════════

/**
 * Charge les permissions effectives pour une organisation — **cached**
 * par `(organizationId, locale)`.
 *
 * ⚠️ **Cached par org** — 2 layouts (org-layout + page) qui appellent
 *    `getOrgPermissions(orgId, 'fr')` partagent la même promesse →
 *    1 seul HTTP call.
 *
 * ⚠️ **Fail-closed** — 401/403 → Set vide (jamais de crash silencieux
 *    qui accorderait des permissions par défaut). Réseau / 5xx →
 *    propage (error boundary).
 *
 * ⚠️ **Filtrage runtime** — les codes retournés par le backend sont
 *    filtrés via `isPermission()` (catalogue constants). Un code
 *    inconnu (backend en avance sur frontend) est ignoré — la
 *    permission sera absente du Set jusqu'à regénération des
 *    constantes. **Comportement fail-closed** : mieux vaut cacher un
 *    bouton que l'afficher pour un user qui n'a pas la perm côté backend.
 *
 * ⚠️ **Scope org uniquement** — pour les permissions plateforme
 *    (`platform.*`), voir `v_user_effective_permissions` côté backend
 *    — même endpoint, mais orgId doit être une org de rattachement
 *    (une org GUC particulière). Cas d'usage futur.
 *
 * @param organizationId - UUID de l'organisation.
 * @param locale - Locale pour les redirections internes. Défaut :
 *                 `routing.defaultLocale`.
 * @returns `Set<PermissionCode>` — vide si 401/403 ou aucune perm.
 *
 * @throws `ApiError` sur réseau / 5xx.
 */
const _loadOrgPermissions = cache(
  async (organizationId: string, locale: Locale): Promise<Set<PermissionCode>> => {
    try {
      const res = await serverRequest<MePermissionsControllerMyPermissionsResponse>(
        '/v1/me/permissions',
        {
          query: { organizationId },
          locale,
          redirectOn401: false, // ← fail-closed nous-mêmes
        },
      );

      const out = new Set<PermissionCode>();
      // ⚠️ Filtre les codes inconnus — évite qu'un code backend
      // (ex. `foo.bar`) soit injecté dans le Set et masqué par un
      // `PermissionCode` qui ne l'inclut pas.
      for (const raw of res.permissions) {
        if (isPermission(raw)) out.add(raw);
      }
      return out;
    } catch (err) {
      // 401/403 → Set vide (fail-closed sur les permissions).
      if (isApiError(err) && (err.status === 401 || err.status === 403)) {
        return new Set<PermissionCode>();
      }
      throw err;
    }
  },
);

/**
 * Charge les permissions effectives pour une organisation — **cached**.
 *
 * @example Server Component — filtrer les actions selon les perms
 *   ```tsx
 *   export default async function OrgPage({ params }: { params: Promise<{ organizationId: string }> }) {
 *     const { organizationId } = await params;
 *     const perms = await getOrgPermissions(organizationId);
 *     return (
 *       <>
 *         {hasPermission(perms, PERMISSION.INVOICES_WRITE) && <NewInvoiceButton />}
 *       </>
 *     );
 *   }
 *   ```
 */
export function getOrgPermissions(
  organizationId: string,
  locale?: string,
): Promise<Set<PermissionCode>> {
  return _loadOrgPermissions(organizationId, normalizeLocale(locale));
}
