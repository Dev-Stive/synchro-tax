/**
 * Rôle : **Chargement de la session courante** (utilisateur + organisations
 * + permissions effectives agrégées) et **des permissions par organisation**
 * — depuis l'API NestJS via le cookie httpOnly `guc_session`. Utilisé par
 * les **Server Components**, **Server Actions** et le **proxy** (protection
 * des routes authentifiées).
 *
 * 3 exports principaux :
 *
 *   1. **`getSession(locale?)`** — charge en parallèle `user`, `organizations`,
 *      session courante (`/v1/me`, `/v1/me/organizations`, `/v1/me/sessions`)
 *      PUIS charge les permissions de CHAQUE organisation en parallèle
 *      (`/v1/me/permissions?organizationId=X`) et les agrège dans
 *      `Session.permissions` (union, dédupliquée). **Cached** par requête
 *      (`React.cache`).
 *
 *   2. **`requireSession(locale?)`** — idem mais **redirige** vers
 *      `authPaths.login` si la session est nulle (401/403). À utiliser
 *      dans les layouts/pages qui exigent une session valide.
 *
 *   3. **`getOrgPermissions(orgId, locale?)`** — charge les permissions
 *      effectives pour UNE organisation. **Cached** par `(orgId, locale)`
 *      — fail-closed sur 401/403 (retourne un Set vide). Source unique de
 *      vérité pour le gating UI **dans le contexte d'une org**.
 *
 * ⚠️ **`Session.permissions` N'EST PAS un gate de sécurité org-scoped** —
 *    c'est l'UNION des permissions de TOUTES les orgs de l'utilisateur.
 *    Un `has(PERMISSION.INVOICES_WRITE)` sur ce Set retourne `true` dès
 *    que l'utilisateur a cette permission dans N'IMPORTE QUELLE org.
 *    Utilisations légitimes :
 *      - afficher/masquer un **menu global** (« Mes factures ») ;
 *      - router l'atterrissage post-login (staff → `/o/:id/dashboard`,
 *        customer → `/portal/:slug`) ;
 *      - dériver des **capacités transverses** (« peut créer une org ? »).
 *    Utilisations INTERDITES :
 *      - afficher un bouton « Nouvelle facture » DANS le contexte
 *        `/o/[organizationId]/…` → utiliser `getOrgPermissions(orgId)` ;
 *      - conditionner une server action qui écrit sur une org →
 *        re-vérifier côté backend (la RLS est la défense ultime).
 *
 * ⚠️ **Ne PAS remplacer `getSession` par une lecture directe du cookie** —
 *    le cookie `guc_session` est `httpOnly` (invisible en JS) et contient
 *    un token opaque. La source de vérité est `/v1/me`. Une lecture cookie
 *    sans vérification backend créerait une **faille d'authentification
 *    silencieuse**.
 *
 * ⚠️ **Comportement sur erreurs** :
 *      - `401` / `403` sur `/v1/me` → `getSession` retourne `null` ;
 *        `requireSession` redirige vers `/{locale}/login` ;
 *      - network / timeout / `502` / `503` / `504` → avertissement côté
 *        serveur puis `null`, afin qu'une panne API ne bloque pas le
 *        rendu initial ; `requireSession` redirige alors vers login ;
 *      - autres erreurs API inattendues → re-throw vers
 *        `app/[locale]/(app)/error.tsx` ;
 *      - `401` / `403` sur `/v1/me/permissions?organizationId=X` →
 *        Set vide pour CETTE org (fail-closed) ; l'agrégation continue.
 *
 * ⚠️ **`redirect()` throw `NEXT_REDIRECT`** — dans `requireSession` et
 *    `requireOrganization`, l'appel à `redirect()` propage un cas spécial
 *    Next.js. Les callers NE DOIVENT PAS catcher ces erreurs dans un
 *    `try/catch` générique. Voir `isNextControlFlowError`.
 *
 * ⚠️ **`React.cache()` — par requête HTTP** — la déduplication est
 *    scope-render-tree. `getSession('fr')` dans 2 Server Components =
 *    1 seul `Promise.all` (y compris les N appels permissions).
 *    `getOrgPermissions(orgId, 'fr')` dans le layout + la page = 1 seul
 *    HTTP call (dédupliqué avec l'agrégation de `getSession` : le cache
 *    React résout `_loadOrgPermissions(orgId)` une seule fois même si
 *    `_loadSession` et `getOrgPermissions` l'appellent tous les deux).
 *
 * ⚠️ **Types contractuels** — `MeControllerProfileResponse`,
 *    `MyOrganizationsControllerListResponse`,
 *    `MePermissionsControllerMyPermissionsResponse` et
 *    `SessionResponseDto` sont importés de `@workspace/contracts`.
 *    Aucun type dupliqué à la main.
 *
 * ⚠️ **Filtrage runtime des permissions** — `isPermission()` filtre les
 *    codes reçus. Un code inconnu (backend en avance sur frontend) est
 *    ignoré. **Fail-closed** : mieux vaut cacher un bouton que l'afficher
 *    pour un user qui n'a pas la perm côté backend.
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
 *     rediriger les users déjà connectés
 *   - `providers/auth-provider.tsx` — fallback client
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
  MeControllerMyPermissionsResponse,
  MyOrganizationItemDto,
  MyOrganizationsControllerListResponse,
  SessionResponseDto,
} from '@workspace/contracts';

import { routing, type Locale } from '@/i18n/routing';
import { isApiError, isNetworkError, isTimeoutError } from '@/lib/api/errors';
import { serverRequest } from '@/lib/api/server';
import { isPermission, type PermissionCode } from '@/lib/constants/permissions';
import { authPaths, mePaths } from '@/lib/constants/routes';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Utilisateur authentifié — projection publique du profil backend.
 * Alias de `MeControllerProfileResponse` (= `UserResponse`).
 */
export type SessionUser = MeControllerProfileResponse;

/**
 * Organisation accessible par l'utilisateur (staff, client ou fournisseur).
 *
 * ⚠️ **Un user peut avoir 2 entrées pour la même org** (`kind=staff` +
 *    `kind=customer`). Utiliser `(id, kind)` comme clé de liste, PAS
 *    seulement `id`. L'agrégation des permissions déduplique sur `id`
 *    (une seule requête `/v1/me/permissions` par org).
 */
export type SessionOrganization = MyOrganizationItemDto;

/**
 * Session composite — utilisateur + organisations + permissions agrégées.
 *
 * ⚠️ **`permissions` = UNION de TOUTES les orgs de l'utilisateur** —
 *    calculée en interrogeant `/v1/me/permissions?organizationId=X`
 *    pour chaque org unique. Ne JAMAIS utiliser pour du gating
 *    org-scoped (voir avertissement en tête de fichier).
 *
 * ⚠️ **Pour du gating DANS une org** (`/o/:organizationId/…`) →
 *    `getOrgPermissions(organizationId)` retourne le Set réel de
 *    l'org courante, mis en cache et partagé avec l'agrégation.
 */
export interface Session {
  user: SessionUser;
  organizations: SessionOrganization[];
  /**
   * Union (dédupliquée) des permissions effectives sur **toutes** les
   * organisations de l'utilisateur + fallback plateforme éventuel
   * (voir `ResolvePermissionsUseCase` côté backend).
   *
   * ⚠️ Ne pas utiliser pour du gating contextuel d'org.
   */
  permissions: Set<PermissionCode>;
  /**
   * Date d'expiration ISO 8601 de la session courante.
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
 */
function normalizeLocale(raw: string | undefined): Locale {
  return hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
}

// ════════════════════════════════════════════════════════════════════════════
// PERMISSIONS PAR ORGANISATION
// ════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Ce bloc DOIT être déclaré AVANT `_loadSession` — `_loadSession`
//    l'utilise pour agréger les permissions. Inverser l'ordre provoque
//    un `ReferenceError: Cannot access '_loadOrgPermissions' before
//    initialization` au premier appel (const non hoisté).

/**
 * Charge les permissions effectives pour UNE organisation — **cached**
 * par `(organizationId, locale)`.
 *
 * ⚠️ **Fail-closed** — 401/403 → Set vide. Réseau / 5xx → propage
 *    (error boundary).
 *
 * ⚠️ **Filtrage runtime** via `isPermission()` — un code inconnu
 *    (backend en avance sur frontend) est ignoré.
 *
 * ⚠️ **Réponse backend** = `{ permissions: string[] }` (voir
 *    `MeControllerMyPermissionsResponse`). PAS `{ items }`.
 *
 * @internal — passer par `getOrgPermissions` (public) ou l'agrégation
 *            dans `_loadSession`.
 */
const _loadOrgPermissions = cache(
  async (organizationId: string, locale: Locale): Promise<Set<PermissionCode>> => {
    try {
      const res = await serverRequest<MeControllerMyPermissionsResponse>('/v1/me/permissions', {
        query: { organizationId },
        locale,
        redirectOn401: false, // fail-closed nous-mêmes
      });

      const out = new Set<PermissionCode>();
      for (const raw of res.permissions) {
        if (isPermission(raw)) out.add(raw);
      }
      return out;
    } catch (err) {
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
 * ⚠️ **Endpoint requis** — `organizationId` est obligatoire (Zod). Un
 *    appel sans query renvoie `400`. C'est pour ça que `getSession` ne
 *    peut PAS charger « toutes les permissions » en un seul appel : il
 *    doit itérer par org.
 *
 * @example Server Component — filtrer les actions selon les perms
 *   ```tsx
 *   export default async function OrgPage({ params }: { params: Promise<{ organizationId: string }> }) {
 *     const { organizationId } = await params;
 *     const perms = await getOrgPermissions(organizationId);
 *     return (
 *       <>
 *         {perms.has(PERMISSION.INVOICES_WRITE) && <NewInvoiceButton />}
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

// ════════════════════════════════════════════════════════════════════════════
// SESSION LOADER
// ════════════════════════════════════════════════════════════════════════════

/**
 * Charge la session (user + organizations + permissions agrégées) —
 * **cached par requête**.
 *
 * Ordre :
 *   1. `Promise.all` sur `/v1/me`, `/v1/me/organizations`,
 *      `/v1/me/sessions` (3 calls parallèles).
 *   2. Dédup des `organizationId` (un user peut avoir 2 entrées pour
 *      la même org : staff + customer).
 *   3. `Promise.all` sur `_loadOrgPermissions` par org unique
 *      (N calls parallèles — dédupliqués par le cache React si un
 *      composant enfant appelle aussi `getOrgPermissions`).
 *   4. Union des Sets → `Session.permissions`.
 *
 * ⚠️ **Coût** — 3 + N HTTP calls par première session chargée dans le
 *    render-tree (N = nombre d'orgs uniques). Les Server Components
 *    enfants qui appellent `getOrgPermissions(orgId)` **ne re-fetchent
 *    PAS** (cache React dédupliqué).
 *
 * Les erreurs réseau/timeout et les réponses 502/503/504 rendent `null`
 * après journalisation afin de ne pas bloquer le rendu initial.
 *
 * @throws `ApiError` sur les autres erreurs inattendues de l'API.
 *         Les erreurs 401/403 sur `/v1/me/permissions` sont absorbées
 *         par `_loadOrgPermissions` (fail-closed → Set vide).
 */
const _loadSession = cache(async (locale: Locale): Promise<Session | null> => {
  try {
    // ── 1. Trois appels parallèles (cache React partagé) ────────────────
    const [user, orgsRes, sessionsRes] = await Promise.all([
      serverRequest<MeControllerProfileResponse>('/v1/me', {
        locale,
        redirectOn401: false,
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

    const organizations = Array.isArray(orgsRes.items) ? orgsRes.items : [];
    const current = sessionsRes.find((session) => session.isCurrent);

    // Fallback 24h si le backend ne retourne pas la session courante
    // (défensif — SessionGuard + listForUser() la garantissent normalement).
    const expiresAt =
      current?.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    // ── 2. Org ids dédupliqués (staff + customer = 1 seul appel) ────────
    const uniqueOrgIds = Array.from(new Set(organizations.map((o) => o.id)));

    // ── 3. Chargement parallèle des permissions par org ─────────────────
    //         Fail-closed : une erreur 401/403 sur une org → Set vide
    //         pour cette org, sans casser le reste.
    const perOrgSets = await Promise.all(
      uniqueOrgIds.map((orgId) => _loadOrgPermissions(orgId, locale)),
    );

    // ── 4. Union — dédupliquée ──────────────────────────────────────────
    const permissions = new Set<PermissionCode>();
    for (const set of perOrgSets) {
      for (const code of set) {
        permissions.add(code);
      }
    }

    return { user, organizations, expiresAt, permissions };
  } catch (err) {
    // 401/403 sur /v1/me → null (le caller requireSession redirigera).
    if (isApiError(err) && (err.status === 401 || err.status === 403)) {
      return null;
    }
    if (
      isNetworkError(err) ||
      isTimeoutError(err) ||
      (isApiError(err) && [502, 503, 504].includes(err.status))
    ) {
      console.warn('[getSession] API indisponible; rendu sans session.', {
        status: isApiError(err) ? err.status : undefined,
        code: isApiError(err) ? err.code : undefined,
      });
      return null;
    }

    // Erreur API inattendue → propage (error boundary affiche error.tsx).
    throw err;
  }
});

/**
 * Charge la session courante (user + organizations + permissions agrégées)
 * — **cached**.
 *
 * ⚠️ **Cached par (locale)** — 2 locales différentes = 2 cache entries.
 *    Rare en pratique (la locale vient de `params.locale`).
 *
 * @param locale - Locale d'affichage. Défaut : `routing.defaultLocale`.
 * @returns `Session` ou `null` si 401/403 ou API temporairement indisponible.
 *
 * @throws `ApiError` sur les autres erreurs inattendues de l'API.
 *
 * @example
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
 *    `try/catch` générique.
 *
 * ⚠️ **`getSession` retourne `null` sur réseau / timeout / 502 / 503 / 504** ;
 *    `requireSession` redirige alors vers login.
 *
 * @throws `NEXT_REDIRECT` si 401/403 → `/{locale}/login`.
 * @throws `ApiError` sur les autres erreurs inattendues de l'API.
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
 * ⚠️ **Usage** — `app/[locale]/(app)/o/[organizationId]/layout.tsx`.
 *    Empêche un user d'accéder à une org dont il n'est pas membre (URL
 *    forgée) AVANT que les pages enfants ne tentent un fetch.
 *
 * @throws `NEXT_REDIRECT` :
 *   - vers `/{locale}/login` si 401/403 (via `requireSession`) ;
 *   - vers `/{locale}/me/organizations` si l'org n'est pas accessible.
 * @throws `ApiError` sur les erreurs API inattendues.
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
