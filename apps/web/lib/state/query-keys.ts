/**
 * Rôle : **Clés TanStack Query centralisées** — source unique de vérité
 * pour toutes les `queryKey` du projet. Chaque feature expose un objet
 * de clés (`authKeys`, `invoicingKeys`, …) avec une convention uniforme :
 *
 *   - **`all`** — racine de la feature (invalide TOUTES ses queries).
 *   - **`<resource>.all()`** — racine d'une ressource (invalide list + detail).
 *   - **`<resource>.list(params?)`** — liste paginée/filtrée.
 *   - **`<resource>.detail(id)`** — fiche individuelle.
 *   - **`<singleton>()`** — ressource unique (ex. `me`, `me/organizations`).
 *
 * ⚠️ **Pourquoi centraliser** — la cohérence des clés entre
 *    `useQuery` et `queryClient.invalidateQueries` est CRITIQUE. Si
 *    `useSessions` utilise `['auth', 'sessions', 'list']` mais
 *    `useRevokeSession` invalide `['sessions']`, l'invalidation ne
 *    touchera PAS la liste (bug silencieux). Centraliser élimine
 *    cette classe de bug par construction.
 *
 * ⚠️ **Hiérarchie préfixe** — React Query invalide par **préfixe** :
 *    `invalidateQueries({ queryKey: authKeys.sessions.all() })` invalide
 *    `['auth', 'sessions']`, `['auth', 'sessions', 'list', …]` ET
 *    `['auth', 'sessions', 'detail', id]`. C'est le comportement
 *    voulu — un `revokeSession` invalide TOUTE la ressource sessions
 *    (liste ET détail).
 *
 * ⚠️ **Objet `params` — stabilité référentielle** — React Query compare
 *    les `queryKey` par **deep equality**, donc un objet `{ limit: 20 }`
 *    recréé à chaque rendu ne déclenche PAS de refetch. Mais pour
 *    éviter le coût CPU du hash à chaque rendu, préférer `useMemo` sur
 *    l'objet params au call site :
 *    ```ts
 *    const params = useMemo(() => ({ limit: 20, cursor }), [cursor]);
 *    useQuery({ queryKey: authKeys.users.list(params), … });
 *    ```
 *
 * ⚠️ **Pas de `mutationKey`** — les mutations TanStack Query v5 sont
 *    identifiées par leur `mutationFn`, pas par une clé globale.
 *    Seules les `queryKey` sont centralisées ici.
 *
 * ⚠️ **Valeurs par défaut des listes** — voir `PAGINATION` de
 *    `@/lib/constants/config` (`defaultPageSize=50`, `maxPageSize=200`,
 *    `pageSizeOptions=[10,20,50,100,200]`). Les hooks doivent utiliser
 *    `usePagination()` (`@/lib/hooks/use-pagination`) qui applique ces
 *    bornes automatiquement.
 *
 * ⚠️ **Features listées** — seules les features qui utilisent
 *    TanStack Query ont un export. Ajouter un nouveau feature = ajouter
 *    un objet `xxxKeys` + une entrée dans `keys` (namespace combiné).
 *
 * Dépend de : AUCUN (factory pure — pas d'import runtime).
 *
 * Utilisé par :
 *   - `features/auth/hooks/*.ts` (`use-profile`, `use-sessions`,
 *     `use-devices`, `use-mfa-factors`, `use-consents`, `use-users`,
 *     `use-oauth`, …)
 *   - `features/<feature>/hooks/*.ts` (même pattern que auth)
 *   - `providers/query-provider.tsx` (pour `queryClient.invalidateQueries`)
 *   - `lib/state/query-provider.tsx` (invalidation globale au logout)
 *
 * Migrations d'origine : aucune (module pur).
 */

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Paramètres génériques d'une liste (limit, cursor, filtres métier).
 *
 * ⚠️ **Volontairement permissif** — les hooks affinent le typage au
 *    call site. Exemple avec `useUsers` :
 *    ```ts
 *    useQuery({
 *      queryKey: authKeys.users.list({ q, limit, cursor }),
 *      queryFn: () => authApi.users.list({ q, limit, cursor }),
 *    });
 *    ```
 *
 * ⚠️ **`Record<string, unknown>` plutôt que `any`** — force un cast
 *    explicite si on lit les params, évite les `any` silencieux.
 */
export type QueryParams = Record<string, unknown>;

/**
 * Contrat d'un resource keys — `{ all, list, detail }`.
 *
 * ⚠️ **`T` est le préfixe tuple** (ex. `['auth', 'sessions']`). Les
 *    méthodes retournent des tuples étendus, ce qui permet l'invalidation
 *    par préfixe côté `queryClient.invalidateQueries`.
 */
export interface ResourceKeys<T extends readonly string[]> {
  /** Racine de la ressource — invalide list + detail (préfixe). */
  all: () => T;
  /** Liste paginée/filtrée — `params` deep-compared par React Query. */
  list: (params?: QueryParams) => readonly [...T, 'list', QueryParams];
  /** Fiche individuelle — `id` doit être stable (UUID ou clé naturelle). */
  detail: (id: string) => readonly [...T, 'detail', string];
}

/**
 * Factory d'un resource keys — évite la duplication sur ~20 features.
 *
 * @example
 *   const sessions = resource('auth', 'sessions');
 *   sessions.all();               // ['auth', 'sessions']
 *   sessions.list({ limit: 20 }); // ['auth', 'sessions', 'list', { limit: 20 }]
 *   sessions.detail('abc');       // ['auth', 'sessions', 'detail', 'abc']
 */
function resource<T extends readonly [string, ...string[]]>(...base: T): ResourceKeys<T> {
  return {
    all: () => base,
    list: (params = {}) => [...base, 'list', params] as const,
    detail: (id) => [...base, 'detail', id] as const,
  };
}

// ════════════════════════════════════════════════════════════════════════════
// AUTH — feature principale (login, MFA, sessions, devices, consents, users)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Clés TanStack Query pour la feature **auth**.
 *
 * Couvre :
 *   - **`me`** — profil utilisateur courant (`GET /v1/me`).
 *   - **`sessions`** — sessions actives (`GET /v1/me/sessions`).
 *   - **`devices`** — appareils enregistrés (`GET /v1/me/devices`).
 *   - **`mfaFactors`** — facteurs MFA (`GET /v1/me/mfa/factors`).
 *   - **`recoveryCodes`** — codes de secours (`GET /v1/me/mfa/recovery-codes`).
 *   - **`consents`** — consentements RGPD (`GET /v1/me/consents`).
 *   - **`oauthIdentities`** — providers OAuth liés (`GET /v1/me/oauth/identities`).
 *   - **`users`** — utilisateurs plateforme (`GET /v1/platform/users` — admin).
 *
 * @example Charger les sessions actives
 *   ```tsx
 *   const { data } = useQuery({
 *     queryKey: authKeys.sessions.list({ limit: 20 }),
 *     queryFn: () => authApi.sessions.list({ limit: 20 }),
 *   });
 *   ```
 *
 * @example Invalider toutes les sessions après révocation
 *   ```ts
 *   queryClient.invalidateQueries({ queryKey: authKeys.sessions.all() });
 *   ```
 *
 * @example Charger le profil
 *   ```tsx
 *   const { data: me } = useQuery({
 *     queryKey: authKeys.me(),
 *     queryFn: () => authApi.me(),
 *   });
 *   ```
 */
export const authKeys = {
  /** Racine auth — `['auth']`. Invalide TOUTES les queries auth. */
  all: ['auth'] as const,

  /** Profil utilisateur courant — singleton (pas de list/detail). */
  me: () => ['auth', 'me'] as const,

  /** Sessions actives (`/v1/me/sessions`). */
  sessions: resource('auth', 'sessions'),

  /** Appareils enregistrés (`/v1/me/devices`). */
  devices: resource('auth', 'devices'),

  /** Facteurs MFA (`/v1/me/mfa/factors`). */
  mfaFactors: resource('auth', 'mfa-factors'),

  /** Codes de secours MFA (`/v1/me/mfa/recovery-codes`). */
  recoveryCodes: resource('auth', 'recovery-codes'),

  /** Consentements RGPD (`/v1/me/consents`). */
  consents: resource('auth', 'consents'),

  /** Providers OAuth liés (`/v1/me/oauth/identities`) — singleton liste. */
  oauthIdentities: () => ['auth', 'oauth-identities'] as const,

  /** Utilisateurs plateforme (`/v1/platform/users`) — admin only. */
  users: resource('auth', 'users'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// ME — self-service (profil, orgs, permissions)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Clés pour la feature **me** (self-service : organisations accessibles,
 * permissions effectives par org).
 *
 * ⚠️ **Distinctes de `authKeys.me`** — `authKeys.me()` retourne le
 *    PROFIL (`/v1/me`), `meKeys.organizations()` retourne la LISTE
 *    des organisations (`/v1/me/organizations`). Deux queries
 *    différentes, deux caches.
 */
export const meKeys = {
  all: ['me'] as const,

  /** Organisations accessibles (`/v1/me/organizations`). */
  organizations: () => ['me', 'organizations'] as const,

  /**
   * Permissions effectives pour une org (`/v1/me/permissions?organizationId=X`).
   *
   * ⚠️ **La clé inclut `organizationId`** — chaque org a ses propres
   *    permissions. `getOrgPermissions(orgA)` et `getOrgPermissions(orgB)`
   *    sont 2 queries distinctes, invalider l'une ne touche PAS l'autre.
   */
  permissions: (organizationId: string) => ['me', 'permissions', organizationId] as const,
} as const;

// ════════════════════════════════════════════════════════════════════════════
// ACCESS-CONTROL — RBAC (rôles, permissions, grants)
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **access-control** (rôles, permissions, grants). */
export const accessControlKeys = {
  all: ['access-control'] as const,
  roles: resource('access-control', 'roles'),
  permissions: resource('access-control', 'permissions'),
  grants: resource('access-control', 'grants'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// ACCOUNTING — parties prenantes, catégories comptables
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **accounting** (business parties, catégories comptables). */
export const accountingKeys = {
  all: ['accounting'] as const,
  businessParties: resource('accounting', 'business-parties'),
  categoryAccounts: resource('accounting', 'category-accounts'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// APP-PLATFORM — admin plateforme GUC
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **app-platform** (admin plateforme : users, settings). */
export const appPlatformKeys = {
  all: ['app-platform'] as const,
  users: resource('app-platform', 'users'),
  settings: () => ['app-platform', 'settings'] as const,
} as const;

// ════════════════════════════════════════════════════════════════════════════
// COMPLIANCE — RGPD (data requests, retention policies)
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **compliance** (RGPD : data requests, retention policies). */
export const complianceKeys = {
  all: ['compliance'] as const,
  dataRequests: resource('compliance', 'data-requests'),
  retentionPolicies: resource('compliance', 'retention-policies'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// DECLARATIONS — déclarations fiscales
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **declarations** (déclarations fiscales). */
export const declarationsKeys = {
  all: ['declarations'] as const,
  declarations: resource('declarations', 'declarations'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// DOCUMENTS — fichiers, PDFs, pièces jointes
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **documents** (fichiers, PDFs, pièces jointes). */
export const documentsKeys = {
  all: ['documents'] as const,
  documents: resource('documents', 'documents'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// INTEGRATIONS — webhooks, clés API, connecteurs
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **integrations** (webhooks, clés API, connecteurs). */
export const integrationsKeys = {
  all: ['integrations'] as const,
  integrations: resource('integrations', 'integrations'),
  webhooks: resource('integrations', 'webhooks'),
  apiKeys: resource('integrations', 'api-keys'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// INVOICING — factures, lignes, PDFs
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **invoicing** (factures, lignes). */
export const invoicingKeys = {
  all: ['invoicing'] as const,
  invoices: resource('invoicing', 'invoices'),
  invoiceLines: resource('invoicing', 'invoice-lines'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// LEDGER — comptabilité (plans, journaux, écritures)
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **ledger** (comptabilité : plans, journaux, écritures). */
export const ledgerKeys = {
  all: ['ledger'] as const,
  accountPlans: resource('ledger', 'account-plans'),
  accountingCategories: resource('ledger', 'accounting-categories'),
  journals: resource('ledger', 'journals'),
  journalEntries: resource('ledger', 'journal-entries'),
  journalLines: resource('ledger', 'journal-lines'),
  ledgerAccounts: resource('ledger', 'ledger-accounts'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// MARKETPLACE — organisations publiques, catégories
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **marketplace** (organisations publiques, catégories). */
export const marketplaceKeys = {
  all: ['marketplace'] as const,
  publicOrganizations: resource('marketplace', 'public-organizations'),
  categories: resource('marketplace', 'categories'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// NOTIFICATIONS — notifs utilisateur, préférences
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **notifications** (notifs utilisateur, préférences). */
export const notificationsKeys = {
  all: ['notifications'] as const,
  notifications: resource('notifications', 'notifications'),
  preferences: () => ['notifications', 'preferences'] as const,
} as const;

// ════════════════════════════════════════════════════════════════════════════
// ORGANIZATIONS — CRUD org, membres, invitations
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **organizations** (CRUD org, membres, invitations). */
export const organizationsKeys = {
  all: ['organizations'] as const,
  organizations: resource('organizations', 'organizations'),
  memberships: resource('organizations', 'memberships'),
  invitations: resource('organizations', 'invitations'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// PAYMENTS — paiements, transactions
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **payments** (paiements, transactions). */
export const paymentsKeys = {
  all: ['payments'] as const,
  payments: resource('payments', 'payments'),
  transactions: resource('payments', 'transactions'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// PAYROLL — employés, bulletins de paie
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **payroll** (employés, bulletins de paie). */
export const payrollKeys = {
  all: ['payroll'] as const,
  employees: resource('payroll', 'employees'),
  payslips: resource('payroll', 'payslips'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// REFERENCE — données de référence (devises, pays, locales, taux)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Clés TanStack Query des ressources **reference**.
 *
 * Les listes conservent leurs filtres dans la clé; les routes auxiliaires
 * (`enabled`, `cemac`, `byCountry`, etc.) ont des clés dédiées sous la
 * racine de leur ressource afin que `all()` les invalide aussi.
 */
export const referenceKeys = {
  all: ['reference'] as const,
  countries: {
    ...resource('reference', 'countries'),
    enabled: () => ['reference', 'countries', 'enabled'] as const,
    cemac: () => ['reference', 'countries', 'cemac'] as const,
  },
  currencies: {
    ...resource('reference', 'currencies'),
    enabled: () => ['reference', 'currencies', 'enabled'] as const,
  },
  locales: {
    ...resource('reference', 'locales'),
    enabled: () => ['reference', 'locales', 'enabled'] as const,
  },
  taxAuthorities: {
    ...resource('reference', 'tax-authorities'),
    byCountry: (countryCode: string) =>
      ['reference', 'tax-authorities', 'country', countryCode] as const,
    byCode: (code: string) => ['reference', 'tax-authorities', 'code', code] as const,
  },
  taxCentres: {
    ...resource('reference', 'tax-centres'),
    byAuthority: (authorityId: string) =>
      ['reference', 'tax-centres', 'authority', authorityId] as const,
  },
  identifierSchemes: {
    ...resource('reference', 'identifier-schemes'),
    byCountry: (countryCode: string) =>
      ['reference', 'identifier-schemes', 'country', countryCode] as const,
  },
  exchangeRates: {
    ...resource('reference', 'exchange-rates'),
    rate: (base: string, quote: string, date?: string) =>
      ['reference', 'exchange-rates', 'rate', base, quote, date ?? 'today'] as const,
  },
  taxRates: resource('reference', 'tax-rates'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// SUPPORT — tickets, conversations
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **support** (tickets, conversations). */
export const supportKeys = {
  all: ['support'] as const,
  tickets: resource('support', 'tickets'),
  conversations: resource('support', 'conversations'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// TAX — taux de taxe, retours fiscaux
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **tax** (taux de taxe, retours fiscaux). */
export const taxKeys = {
  all: ['tax'] as const,
  taxRates: resource('tax', 'tax-rates'),
  taxReturns: resource('tax', 'tax-returns'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// TREASURY — comptes bancaires, transactions
// ════════════════════════════════════════════════════════════════════════════

/** Clés pour **treasury** (comptes bancaires, transactions). */
export const treasuryKeys = {
  all: ['treasury'] as const,
  accounts: resource('treasury', 'accounts'),
  transactions: resource('treasury', 'transactions'),
} as const;

// ════════════════════════════════════════════════════════════════════════════
// NAMESPACE COMBINÉ — accès dynamique + reset global
// ════════════════════════════════════════════════════════════════════════════

/**
 * Namespace combiné — permet `keys.auth.me()` au lieu de `authKeys.me()`.
 *
 * ⚠️ **Usage optionnel** — les exports individuels (`authKeys`,
 *    `meKeys`, …) suffisent pour 99 % des cas. Ce namespace est un
 *    raccourci pour les helpers dynamiques (ex. reset global au logout).
 *
 * @example Invalider TOUTES les queries (logout hard)
 *   ```ts
 *   Object.values(keys).forEach((k) => {
 *     queryClient.invalidateQueries({ queryKey: k.all });
 *   });
 *   ```
 *
 * @example Invalider une feature par nom
 *   ```ts
 *   const feature = 'invoicing' as const;
 *   queryClient.invalidateQueries({ queryKey: keys[feature].all });
 *   ```
 */
export const keys = {
  auth: authKeys,
  me: meKeys,
  accessControl: accessControlKeys,
  accounting: accountingKeys,
  appPlatform: appPlatformKeys,
  compliance: complianceKeys,
  declarations: declarationsKeys,
  documents: documentsKeys,
  integrations: integrationsKeys,
  invoicing: invoicingKeys,
  ledger: ledgerKeys,
  marketplace: marketplaceKeys,
  notifications: notificationsKeys,
  organizations: organizationsKeys,
  payments: paymentsKeys,
  payroll: payrollKeys,
  reference: referenceKeys,
  support: supportKeys,
  tax: taxKeys,
  treasury: treasuryKeys,
} as const;
