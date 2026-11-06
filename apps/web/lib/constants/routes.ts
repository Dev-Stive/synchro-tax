/**
 * Rôle : **Catalogue centralisé des routes de l'application** Next.js
 * (navigation UI), des routes BFF (`/app/api/*`), et des liens externes.
 * **Source de vérité unique** — aucun composant ne doit hardcoder un path
 * (`href="/login"`, `router.push('/dashboard')`), toujours importer depuis
 * ce fichier.
 *
 * ⚠️ **3 couches distinctes, NE PAS confondre** :
 *
 *    1. **Routes APP** (`authPaths`, `mePaths`, `orgPaths(orgId)`, …) —
 *       chemins **relatifs à la racine Next.js**, SANS préfixe locale.
 *       Utilisés avec `<Link>` / `redirect()` / `useRouter()` de
 *       `@/i18n/navigation` (qui ajoute automatiquement `/{locale}`).
 *       ⚠️ **Ne JAMAIS préfixer avec `/fr`** — next-intl le fait.
 *
 *    2. **Routes BFF** (`BFF.*`) — chemins **absolus** des route handlers
 *       Next.js dans `app/api/*`. Appelés par `fetch()` côté client
 *       (login/logout/refresh pour gérer le cookie httpOnly, health,
 *       webhooks). Hors `[locale]`.
 *
 *    3. **Routes backend API** (`/v1/*`) — **PAS dans ce fichier**.
 *       Chaque feature a ses propres constantes dans
 *       `features/{fk}/api/api.ts`. Ce fichier ne contient QUE
 *       l'UI + les rares routes BFF.
 *
 * ⚠️ **Cas particulier `oauthCallback`** — la route handler Next.js
 *    `app/auth/callback/route.ts` est **HORS `[locale]`** (le backend
 *    redirige vers `oauth.successRedirectUri` sans locale). Elle lit le
 *    cookie `guc_session`, récupère la locale du profil utilisateur,
 *    et redirige vers `/{locale}/dashboard`. Voir
 *    `BFF.oauthCallbackRoute` et `authPaths.oauthCallback` ci-dessous.
 *
 * ⚠️ **Anomalie connue** — `me/users` et `me/user-sessions` existent
 *    dans le FS mais leur emplacement sémantique est incorrect (`users`
 *    devrait être sous `platform/`, `sessions` est déjà sous `me/`).
 *    Ces routes sont conservées telles quelles pour ne pas casser
 *    l'existant — refactor séparé à prévoir.
 *
 * Dépend de :
 *   - rien (fichier pur de constantes)
 *
 * Utilisé par (liste non exhaustive) :
 *   - `components/layout/app-sidebar.tsx` — items de menu (org-scoped + me)
 *   - `components/layout/app-breadcrumb.tsx` — mapping path → label
 *   - `components/layout/user-menu.tsx` — liens `/me/profile`, `/logout`
 *   - `components/auth/login-form.tsx` — lien `/register`, redirection post-login
 *   - `components/auth/register-form.tsx` — lien `/login`, redirection post-register
 *   - `components/common/permission-gate.tsx` — non, n/a
 *   - `lib/api/client.ts` — `BFF.auth.logout` pour la déconnexion
 *   - `lib/auth/session.ts` — redirections post-auth
 *   - `proxy.ts` — `authPaths.login` (redirection si non authentifié)
 *   - `app/[locale]/(auth)/login/page.tsx` — `redirect(authPaths.mfa)` après MFA
 *   - `app/[locale]/(app)/layout.tsx` — redirection si non authentifié
 *   - `app/auth/callback/route.ts` — redirection vers `orgPaths(locale)` (imports)
 *   - `features/`*`/hooks/index.ts` — liens de détail pour optimistic navigation
 *
 * Migrations d'origine : aucune (frontend uniquement — les routes backend
 * sont dans `apps/api/src/features/*/ `*`; /*.controller.ts`).
 */

// ════════════════════════════════════════════════════════════════════════════
// AUTH — pages publiques du groupe `(auth)` (sans session)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Routes du groupe `[locale]/(auth)` — accessibles SANS session.
 *
 * ⚠️ **Toutes les routes sont des `href` relatifs** — préfixer par
 *    `/fr/...` casse le multi-locale. Utiliser avec `<Link>` de
 *    `@/i18n/navigation` (qui préfixe).
 *
 * ⚠️ **Routes avec `[slug]`** — login/register contextualisés par
 *    organisation (`<slug>.guc.cm/login`). Le slug est résolu en
 *    `organization_id` côté backend → restreint les comptes candidats
 *    aux membres actifs de l'org.
 */
export const authPaths = {
  /** Connexion générique (sans contexte org). */
  login: '/login',
  /** Connexion contextualisée par slug d'org. */
  loginByOrg: (slug: string) => `/login/${slug}`,
  /** Inscription générique. */
  register: '/register',
  /** Inscription contextualisée par slug d'org. */
  registerByOrg: (slug: string) => `/register/${slug}`,
  /** Vérification OTP (email/téléphone). */
  verify: '/verify',
  /** Demande de reset mot de passe. */
  resetPassword: '/password/reset',
  /** Confirmation reset (token en query). */
  resetPasswordConfirm: '/reset-password/confirm',
  /** Second facteur (TOTP ou recovery code). */
  mfa: '/mfa',

  /**
   * Landing OAuth — cible des redirections backend en cas d'erreur
   * `link_required` (`/login?oauth_link=<provider>&email=<masked>`) ou
   * `cancelled` (`/login?oauth_cancelled=<errorCode>`). Ces query
   * params sont lus par `<LoginForm />` (toasts).
   *
   * ⚠️ **Ce n'est PAS un `href`** — la page login gère les query params
   *    via `useSearchParams()`. Exposé ici pour documentation.
   */
  oauthLinkLanding: '/login', // ← même route que `login`, params différents
} as const;

// ════════════════════════════════════════════════════════════════════════════
// ME — self-service utilisateur (`[locale]/(app)/me/*`)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Routes du groupe `[locale]/(app)/me/*` — self-service utilisateur
 * authentifié (SessionGuard, PAS org-scoped).
 *
 * ⚠️ **Aucune n'exige de `organizationId`** — ces pages listent les
 *    données globales de l'utilisateur (ses sessions, ses devices, ses
 *    consentements, ses liens OAuth multi-orgs).
 */
export const mePaths = {
  /** Profil utilisateur (nom, email, téléphone, locale, avatar). */
  profile: '/me/profile',
  /** Sessions actives (révocation ciblée ou globale). */
  sessions: '/me/sessions',
  /** Appareils enregistrés (push notifications, révocation). */
  devices: '/me/devices',
  /** Facteurs MFA (TOTP enrôlement, recovery codes). */
  mfaFactors: '/me/mfa-factors',
  /** Consentements RGPD (historique append-only). */
  userConsents: '/me/user-consents',
  /** Notifications in-app (listing + mark-as-read). */
  notifications: '/me/notifications',
  /** Préférences notifications (canal × événement). */
  notificationPreferences: '/me/notification-preferences',
  /** Historique d'envois notifications (email, SMS, push). */
  notificationDeliveries: '/me/notification-deliveries',
  /** Organisations accessibles (staff + client + fournisseur). */
  organizations: '/me/organizations',
  /** Préférences utilisateur (thème, locale, timezone). */
  preferences: '/me/preferences',
  /** Demandes RGPD (accès, export, effacement). */
  dataRequests: '/me/data-requests',
  dataRequestDetail: (id: string) => `/me/data-requests/${id}`,
  dataRequestNew: '/me/data-requests/new',

  // ── OAuth ────────────────────────────────────────────────────────────
  /**
   * **NOUVEAU** — Gestion des liens OAuth (Google, Facebook, Apple).
   * Liste les providers liés, permet d'initier un lien (`POST /link` via
   * popup SPA) et de délier (`DELETE /unlink`).
   *
   * Consomme :
   *   - `GET /v1/me/oauth/identities` — liste
   *   - `POST /v1/auth/oauth/:provider/link` — ajout
   *   - `DELETE /v1/auth/oauth/:provider/unlink` — retrait
   */
  oauthIdentities: '/me/oauth-identities',

  // ── Anomalies legacy (ne pas retirer sans refactor) ──────────────────
  /**
   * @deprecated Emplacement incorrect — devrait être `platform/users`.
   * Utiliser `platformPaths.users` (à créer en refactor).
   */
  usersLegacy: '/me/users',
  /**
   * @deprecated Doublon de `me/sessions` — probablement legacy.
   */
  userSessionsLegacy: '/me/user-sessions',
} as const;

// ════════════════════════════════════════════════════════════════════════════
// ORGANISATION — pages org-scoped (`[locale]/(app)/o/[organizationId]/*`)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Factory de routes org-scoped — **le pattern à utiliser** pour tous les
 * liens vers une organisation. Prend `organizationId` (UUID) en
 * paramètre et retourne un objet de routes préfixées.
 *
 * ⚠️ **Pattern d'usage** (Server Component / hook) :
 * ```typescript
 * const org = orgPaths(organizationId);
 * <Link href={org.dashboard}>Tableau de bord</Link>
 * <Link href={org.marketplace.catalogItems}>Catalogue</Link>
 * <Link href={org.marketplace.catalogItemDetail(itemId)}>Détail</Link>
 * ```
 *
 * ⚠️ **Ne PAS appeler `orgPaths()` plusieurs fois** — le résultat est
 *    un objet frais à chaque appel. Stocker `const org = orgPaths(id)`
 *    et réutiliser.
 */
export function orgPaths(organizationId: string) {
  const base = `/o/${organizationId}`;

  return {
    // ── Dashboard ──────────────────────────────────────────────────────
    dashboard: `${base}/dashboard`,
    settings: `${base}/settings`,

    // ── Comptabilité ───────────────────────────────────────────────────
    accounting: `${base}/accounting`,
    accountingCategories: `${base}/accounting/categories`,
    accountingEntries: `${base}/accounting/entries`,
    accountingPeriods: `${base}/accounting/periods`,
    businessParties: `${base}/accounting/business-parties`,

    // ── Facturation ────────────────────────────────────────────────────
    invoicing: `${base}/invoicing`,
    invoices: `${base}/invoicing/invoices`,
    invoiceDetail: (id: string) => `${base}/invoicing/invoices/${id}`,
    invoiceNew: `${base}/invoicing/invoices/new`,
    quotes: `${base}/invoicing/quotes`,
    creditNotes: `${base}/invoicing/credit-notes`,

    // ── Déclarations ───────────────────────────────────────────────────
    declarations: `${base}/declarations`,
    declarationCases: `${base}/declarations/declaration-cases`,
    declarationCaseDetail: (id: string) => `${base}/declarations/declaration-cases/${id}`,

    // ── Fiscalité ──────────────────────────────────────────────────────
    tax: `${base}/tax`,
    taxObligations: `${base}/tax/obligations`,
    taxCalculations: `${base}/tax/calculations`,

    // ── Paiements ──────────────────────────────────────────────────────
    payments: `${base}/payments`,
    paymentAttempts: `${base}/payments/payment-attempts`,
    paymentReceipts: `${base}/payments/payment-receipts`,

    // ── Documents ──────────────────────────────────────────────────────
    documents: `${base}/documents`,
    documentDetail: (id: string) => `${base}/documents/${id}`,

    // ── Grand livre ────────────────────────────────────────────────────
    ledger: `${base}/ledger`,
    journalEntries: `${base}/ledger/journal-entries`,
    journalEntryDetail: (id: string) => `${base}/ledger/journal-entries/${id}`,

    // ── Trésorerie ─────────────────────────────────────────────────────
    treasury: `${base}/treasury`,
    financialAccounts: `${base}/treasury/financial-accounts`,

    // ── Paie ───────────────────────────────────────────────────────────
    payroll: `${base}/payroll`,
    employees: `${base}/payroll/employees`,
    payrollRuns: `${base}/payroll/payroll-runs`,
    payrollRunDetail: (id: string) => `${base}/payroll/payroll-runs/${id}`,
    payrollRunNew: `${base}/payroll/payroll-runs/new`,
    payrollLines: `${base}/payroll/payroll-lines`,

    // ── Intégrations ───────────────────────────────────────────────────
    integrations: `${base}/integrations`,
    integrationConnections: `${base}/integrations/connections`,

    // ── App Platform (add-ons) ─────────────────────────────────────────
    appPlatform: `${base}/app-platform`,
    installedApps: `${base}/app-platform/installed-apps`,

    // ── Marketplace (NOUVEAU — arbre entier) ───────────────────────────
    //
    // ⚠️ Le sous-arbre `marketplace` correspond aux 5 groupes
    //    d'endpoints `/v1/marketplace/*` (catalog-items, categories,
    //    attribute-definitions, product-types, suggestions) + les
    //    actions de publication (`POST /:orgId/publish`,
    //    `POST /:orgId/unpublish`).
    marketplace: {
      /** Dashboard marketplace (stats + actions rapides + état publication). */
      root: `${base}/marketplace`,

      // ── Catalogue ─────────────────────────────────────────────────────
      /** Liste paginée des articles (`GET /v1/marketplace/catalog-items`). */
      catalogItems: `${base}/marketplace/catalog-items`,
      /** Détail + galerie + attributs (`GET /:id`, `GET /:id/images`, `GET /:id/attributes`). */
      catalogItemDetail: (id: string) => `${base}/marketplace/catalog-items/${id}`,
      /** Création (`POST /catalog-items`). */
      catalogItemNew: `${base}/marketplace/catalog-items/new`,

      // ── Catégories ────────────────────────────────────────────────────
      /** Arbre + liste plate (`GET /categories/tree`, `GET /categories`). */
      categories: `${base}/marketplace/categories`,
      /** Détail + édition (`GET /:id`, `PATCH /:id`). */
      categoryDetail: (id: string) => `${base}/marketplace/categories/${id}`,
      /** Création (`POST /categories`). */
      categoryNew: `${base}/marketplace/categories/new`,

      // ── Attributs ─────────────────────────────────────────────────────
      /** Liste des définitions (`GET /attribute-definitions`). */
      attributeDefinitions: `${base}/marketplace/attribute-definitions`,
      /** Détail + édition (`GET /:id`, `PATCH /:id`). */
      attributeDefinitionDetail: (id: string) => `${base}/marketplace/attribute-definitions/${id}`,
      /** Création (`POST /attribute-definitions`). */
      attributeDefinitionNew: `${base}/marketplace/attribute-definitions/new`,

      // ── Types de produits (référentiel GLOBAL, read-only) ─────────────
      /** Liste (`GET /product-types` — `@Public()`). */
      productTypes: `${base}/marketplace/product-types`,
      /** Détail par code (`GET /product-types/:code`). */
      productTypeDetail: (code: string) => `${base}/marketplace/product-types/${code}`,

      // ── Suggestions IA ────────────────────────────────────────────────
      /** Historique (`GET /suggestions` — filtres accepted/hasSuggestion). */
      suggestions: `${base}/marketplace/suggestions`,
      /** Détail d'une suggestion (`POST /suggestions/:id/accept|reject`). */
      suggestionDetail: (id: string) => `${base}/marketplace/suggestions/${id}`,

      // ── Publication ───────────────────────────────────────────────────
      /** Settings publication (`POST /:orgId/publish`, `POST /:orgId/unpublish`). */
      publicationSettings: `${base}/marketplace/settings`,
    },
  } as const;
}

// ════════════════════════════════════════════════════════════════════════════
// PLATFORM — pages administrateur GUC (`[locale]/(app)/platform/*`)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Routes du groupe `[locale]/(app)/platform/*` — outils réservés aux
 * `platform_admin` (via `PlatformRoleGuard`).
 *
 * ⚠️ **Anomalie connue** — `platform/users` N'EXISTE PAS (le FS a
 *    `me/users` à la place, ce qui est sémantiquement faux). Ce fichier
 *    documente `platform/users` comme la cible correcte, mais ne crée
 *    PAS la page (refactor séparé à prévoir).
 */
export const platformPaths = {
  /** Organisations (listing, curation marketplace). */
  organizations: '/platform/organizations',
  organizationDetail: (id: string) => `/platform/organizations/${id}`,
  /** Utilisateurs (listing, statut, anonymisation) — **À CRÉER**. */
  users: '/platform/users',
  userDetail: (id: string) => `/platform/users/${id}`,
  /** Référentiels. */
  reference: '/platform/reference',
  referenceCountries: '/platform/reference/countries',
  referenceCurrencies: '/platform/reference/currencies',
  referenceLocales: '/platform/reference/locales',
  referenceLocalesNew: '/platform/reference/locales/new',
  referenceLocalesDetail: (id: string) => `/platform/reference/locales/${id}`,
  referenceExchangeRates: '/platform/reference/exchange-rates',
  referenceExchangeRatesNew: '/platform/reference/exchange-rates/new',
  referenceExchangeRatesDetail: (id: string) => `/platform/reference/exchange-rates/${id}`,
  referenceIdentifierSchemes: '/platform/reference/identifier-schemes',
  referenceTaxAuthorities: '/platform/reference/tax-authorities',
  referenceTaxCentres: '/platform/reference/tax-centres',
  referenceTaxCentresNew: '/platform/reference/tax-centres/new',
  referenceTaxCentresDetail: (id: string) => `/platform/reference/tax-centres/${id}`,
  /** Access control (permissions, rôles, platform_role_assignments). */
  accessControl: '/platform/access-control',
  permissions: '/platform/access-control/permissions',
  permissionNew: '/platform/access-control/permissions/new',
  permissionDetail: (id: string) => `/platform/access-control/permissions/${id}`,
  roles: '/platform/access-control/roles',
  rolePermissions: '/platform/access-control/role-permissions',
  platformRoleAssignments: '/platform/access-control/platform-role-assignments',
  platformRoleAssignmentNew: '/platform/access-control/platform-role-assignments/new',
  platformRoleAssignmentDetail: (id: string) =>
    `/platform/access-control/platform-role-assignments/${id}`,
  /** Support (tickets masqués via `v_support_tickets_masked`). */
  support: '/platform/support',
  /** Audit, anomalies, conformité. */
  compliance: '/platform/compliance',
  /** Intégrations plateforme (providers, connections, routes). */
  integrations: '/platform/integrations',
  /** Notifications plateforme (templates, deliveries). */
  notifications: '/platform/notifications',
  /** App Platform (apps, installations, webhooks). */
  appPlatform: '/platform/app-platform',
  /** Comptabilité plateforme (audit entrées, plans). */
  ledger: '/platform/ledger',
  /** Paiements plateforme (providers, attempts). */
  payments: '/platform/payments',
  /** Fiscalité plateforme (rules, rule sets). */
  tax: '/platform/tax',
} as const;

// ════════════════════════════════════════════════════════════════════════════
// PUBLIC — pages accessibles SANS session (`[locale]/(public)/*` + `(portal)`)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Routes publiques (marketplace, portail client).
 *
 * ⚠️ **Marketplace publique** — annuaire des organisations publiées, PAS
 *    un catalogue global. Chaque org a sa propre page
 *    (`/marketplace/:slug`) avec son catalogue filtré.
 *
 * ⚠️ **Portail client** — landing d'une organisation pour ses clients
 *    (`<slug>.guc.cm/portal`). Sert aux paiements de factures, aux
 *    commandes marketplace, etc.
 */
export const publicPaths = {
  /** Landing principale. */
  home: '/',
  /** Présentation du GUC. */
  about: '/about',
  /** Fonctionnalités de la plateforme. */
  features: '/features',
  /** Centre d'assistance public. */
  support: '/support',
  /** Landing marketplace (liste des orgs publiées). */
  marketplace: '/marketplace',
  /** Page publique d'une org (`GET /v1/organizations/marketplace/:slug`). */
  marketplaceOrg: (slug: string) => `/marketplace/${slug}`,
  /** Lookup léger branding (utilisé pour `<link rel="preload">`). */
  marketplaceOrgLookup: (slug: string) => `/marketplace/${slug}/lookup`,
  /** Portail client d'une org (`<slug>.guc.cm/portal`). */
  portalOrg: (slug: string) => `/portal/${slug}`,
} as const;

// ════════════════════════════════════════════════════════════════════════════
// BFF — Next.js route handlers (`app/api/*` + `app/api/auth/callback`)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Routes BFF (Backend For Frontend) — route handlers Next.js.
 *
 * ⚠️ **Chemins ABSOLUS** — appelés par `fetch()` côté client ou par le
 *    navigateur. **Hors `[locale]`** (pas de préfixe next-intl).
 *
 * ⚠️ **Périmètre strict — UNIQUEMENT les routes qui posent/effacent un
 *    cookie httpOnly `guc_session`** (le navigateur ne peut pas le faire
 *    cross-domain) :
 *      - `login` / `loginByOrg` — pose le cookie après credentials OK ;
 *      - `register` / `registerByOrg` — pose le cookie à la création ;
 *      - `mfaChallenge` — pose le cookie au 2ᵉ facteur validé ;
 *      - `logout` — efface le cookie (`Max-Age=0`) ;
 *      - `refresh` — rotation silencieuse du token ;
 *      - `callback` — cible OAuth (cookie déjà posé par le backend) ;
 *      - `health` / `webhooks` — monitoring, callbacks externes.
 *
 * ⚠️ **NON-BFF — appels DIRECTS client → backend** via `lib/api/client.ts`
 *    (pas de cookie à manipuler) :
 *      - `POST /v1/auth/verify`     — valide un OTP, pas de session ;
 *      - `POST /v1/auth/password-reset/*`   — flow reset, pas de session.
 *    Ces endpoints vivent dans `features/auth/api/api.ts` (constantes
 *    backend), **PAS dans `BFF`**. Le client fetch `API.url/v1/auth/...`
 *    directement (CORS backend autorise `CORS_ORIGINS`).
 *
 * ⚠️ **Routes à slug** (`loginByOrg`, `registerByOrg`) — servies par UN
 *    SEUL fichier `login/[[...slug]]/route.ts` (optional catch-all) qui
 *    matche `/api/auth/login` ET `/api/auth/login/:slug`. Voir le handler.
 *
 * Cf. `app/api/.help` pour le rationnel complet « pourquoi un BFF ».
 */
export const BFF = {
  auth: {
    // ── Login (email + password) ──────────────────────────────────────
    /** `POST /api/auth/login` — pose le cookie `guc_session`. */
    login: '/api/auth/login',
    /** `POST /api/auth/login/{slug}` — login org-scoped. */
    loginByOrg: (slug: string) => `/api/auth/login/${slug}`,

    // ── MFA (2ᵉ facteur) ───────────────────────────────────────────────
    /** `POST /api/auth/mfa/challenge` — pose le cookie si challenge OK. */
    mfaChallenge: '/api/auth/mfa/challenge',

    // ── Session ────────────────────────────────────────────────────────
    /** `POST /api/auth/logout` — efface le cookie (`Max-Age=0`). */
    logout: '/api/auth/logout',
    /** `POST /api/auth/refresh` — rotation silencieuse du token. */
    refresh: '/api/auth/refresh',

    // ── OAuth callback ─────────────────────────────────────────────────
    /**
     * Cible de `OAUTH_SUCCESS_REDIRECT_URI` — le backend redirige ici
     * après login OAuth réussi (302). Lit le cookie (déjà posé par le
     * backend), résout locale + org, redirige vers `/{locale}/o/{orgId}/dashboard`.
     */
    callback: '/api/auth/callback',
  },

  /** `GET /api/health` — health check (`{status, version, uptime}`). */
  health: '/api/health',

  /** `POST /api/webhooks/{provider}` — webhooks entrants. */
  webhooks: (provider: string) => `/api/webhooks/${provider}`,
} as const;

// ════════════════════════════════════════════════════════════════════════════
// EXTERNAL LINKS — URLs stables hors app
// ════════════════════════════════════════════════════════════════════════════

/**
 * Liens externes (documentation, support, pages légales).
 *
 * ⚠️ **Stables** — ces URLs sont référencées dans les emails, les
 *    CGU, les métadonnées SEO. Un changement casse les liens existants.
 */
export const EXTERNAL_LINKS = {
  docs: 'https://docs.guc.cm',
  support: 'mailto:support@guc.cm',
  privacy: 'https://guc.cm/privacy',
  terms: 'https://guc.cm/terms',
  status: 'https://status.guc.cm',
} as const;

// ════════════════════════════════════════════════════════════════════════════
// TYPE UNIONS (utiles pour breadcrumbs, guards, etc.)
// ════════════════════════════════════════════════════════════════════════════

/** Toutes les routes auth (`href` attendus par `<Link>`) — matcher `proxy.ts`. */
export type AuthPath = (typeof authPaths)[keyof typeof authPaths];

/** Toutes les routes me self-service. */
export type MePath = (typeof mePaths)[keyof typeof mePaths];

/** Sous-ensemble public (`/marketplace`, `/portal/:slug`). */
export type PublicPath =
  | (typeof publicPaths)['marketplace']
  | ReturnType<typeof publicPaths.marketplaceOrg>
  | ReturnType<typeof publicPaths.portalOrg>;

/** Toutes les routes plateforme. */
export type PlatformPath = (typeof platformPaths)[keyof typeof platformPaths];

/**
 * Check helper — path appartient-il à un groupe ?
 *
 * Utile pour `proxy.ts` (skip next-intl sur `/api/*` et `/auth/callback`)
 * et pour `<AppBreadcrumb />` (détermine le label de section).
 */
export function isAuthPath(path: string): boolean {
  return (
    path === authPaths.login ||
    path.startsWith('/login/') ||
    path === authPaths.register ||
    path.startsWith('/register/') ||
    path === authPaths.verify ||
    path === authPaths.resetPassword ||
    path.startsWith('/reset-password/') ||
    path === authPaths.mfa
  );
}
