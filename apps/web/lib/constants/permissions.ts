/**
 * Rôle : **Catalogue complet des permissions atomiques** exposées par
 * l'API, avec leur scope (organisation vs plateforme) et leur
 * groupement sémantique pour l'affichage UI. Source de vérité unique
 * côté frontend pour les types `PermissionCode` et les métadonnées
 * d'affichage.
 *
 * ⚠️ **Source de vérité = DB** — ce fichier est un MIROIR du seed
 *    `001_reference_data.sql` (INSERT INTO permissions …). Toute
 *    permission ajoutée en DB DOIT être ajoutée ici, sinon :
 *      - le type `PermissionCode` reste plus étroit que la réalité
 *        (composant `<PermissionGate permission="new.perm" />` refusé
 *        au compile-time) ;
 *      - l'UI `<RoleForm />` ne proposera pas la nouvelle permission.
 *
 *    ⚠️ **Un écart provoque un bug silencieux** — un user avec la
 *       permission `new.perm` (assignée côté admin) verra son `<Button>`
 *       filtré par `<PermissionGate>` (`isPermission('new.perm')` retourne
 *       `false` → bouton caché). Pas de crash, mais perte fonctionnelle.
 *
 * ⚠️ **Pas de helper de vérification runtime ici** — ce fichier exporte
 *    UNIQUEMENT le catalogue (constantes + types + métadonnées). Les
 *    helpers runtime (`hasPermission()`, `hasAnyPermission()`,
 *    `usePermissions()`) vivent dans `lib/auth/permissions.ts` (fichier
 *    séparé — généré plus tard — utilise ce catalogue).
 *
 * ⚠️ **Groupes UI ≠ scopes API** — les groupes (14 catégories :
 *    `organization`, `members`, `accounting`, …) sont un découpage pour
 *    l'affichage. Le scope (`organization` | `platform`) est un attribut
 *    API (table `permissions.scope_kind`). Un groupe peut contenir
 *    des permissions des deux scopes (rare mais possible — ex. dans
 *    certains SaaS, `billing.read` existe org-scoped ET plateforme-scoped
 *    avec des sémantiques différentes).
 *
 * Dépend de :
 *   - rien (fichier pur de constantes — pas d'import)
 *
 * Utilisé par :
 *   - `lib/auth/permissions.ts` — vérifications runtime (`hasPermission`)
 *   - `components/common/permission-gate.tsx` — `PermissionCode` type
 *   - `components/layout/app-sidebar.tsx` — filtrage des items de menu
 *   - `features/access-control/roles/role-form.tsx` — affichage groupé
 *   - `features/access-control/roles/roles.columns.tsx` — badge compteur
 *   - `app/[locale]/(app)/platform/layout.tsx` — gate plateforme
 *   - `hooks/use-permissions.ts` — source du type (via `lib/auth/permissions`)
 *
 * Migrations d'origine :
 *   - `0011_row_level_security` (RLS sur les tables de permissions)
 *   - `0023_addons_marketplace` (permissions marketplace.* ajoutées)
 */

// ════════════════════════════════════════════════════════════════════════════
// PERMISSIONS — enum-like const (source de vérité des codes)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Catalogue des codes de permission, déclarés en `as const` pour
 * produire un union type littéral (`PermissionCode`).
 *
 * ⚠️ **Convention de nommage** (imposée par le CHECK DB
 *    `permissions_code_check` — `^[a-z_]+\.[a-z_]+$`) :
 *      - `<domain>.<action>` (ex. `organization.read`)
 *      - `<domain>` = domaine fonctionnel (`organization`, `members`,
 *        `accounting`, `invoices`, `marketplace`…).
 *      - `<action>` = verbe (`read`, `write`, `validate`, `correct`,
 *        `close_period`, `issue`, `publish`, `submit`, `approve`,
 *        `prepare`, `calculate`, `manage`, `initiate`, `handle_support`…).
 *
 * ⚠️ **Ne JAMAIS renommer** — un code de permission est référencé dans
 *    `role_permissions` (DB). Changer `accounting.write` → `accounting.create`
 *    casserait TOUS les rôles existants (les grants actuels deviendraient
 *    orphelins). Décision V2 : introduire un nouveau code + déprécier
 *    l'ancien via une migration dédiée.
 *
 * ⚠️ **Ordre alphabétique par groupe** — facilite la revue de code et la
 *    comparaison avec le seed SQL. Ne PAS dévier.
 */
export const PERMISSION = {
  // ── Organisation ────────────────────────────────────────────────────
  ORGANIZATION_READ: 'organization.read',
  ORGANIZATION_UPDATE: 'organization.update',

  // ── Membres & accès ────────────────────────────────────────────────
  MEMBERS_READ: 'members.read',
  MEMBERS_MANAGE: 'members.manage',

  // ── Comptabilité (trésorerie) ──────────────────────────────────────
  ACCOUNTING_READ: 'accounting.read',
  ACCOUNTING_WRITE: 'accounting.write',
  ACCOUNTING_VALIDATE: 'accounting.validate',
  ACCOUNTING_CORRECT: 'accounting.correct',
  ACCOUNTING_CLOSE_PERIOD: 'accounting.close_period',

  // ── Tiers (clients / fournisseurs) ─────────────────────────────────
  PARTIES_READ: 'parties.read',
  PARTIES_WRITE: 'parties.write',

  // ── Documents ───────────────────────────────────────────────────────
  DOCUMENTS_READ: 'documents.read',
  DOCUMENTS_WRITE: 'documents.write',

  // ── Facturation ─────────────────────────────────────────────────────
  INVOICES_READ: 'invoices.read',
  INVOICES_WRITE: 'invoices.write',
  INVOICES_ISSUE: 'invoices.issue',

  // ── Fiscalité ───────────────────────────────────────────────────────
  TAX_READ: 'tax.read',
  TAX_CALCULATE: 'tax.calculate',

  // ── Déclarations ────────────────────────────────────────────────────
  DECLARATIONS_READ: 'declarations.read',
  DECLARATIONS_PREPARE: 'declarations.prepare',
  DECLARATIONS_APPROVE: 'declarations.approve',
  DECLARATIONS_SUBMIT: 'declarations.submit',

  // ── Paiements ───────────────────────────────────────────────────────
  PAYMENTS_READ: 'payments.read',
  PAYMENTS_INITIATE: 'payments.initiate',

  // ── Audit ───────────────────────────────────────────────────────────
  AUDIT_READ: 'audit.read',

  // ── Intégrations ────────────────────────────────────────────────────
  INTEGRATIONS_MANAGE: 'integrations.manage',

  // ── Paie ────────────────────────────────────────────────────────────
  PAYROLL_READ: 'payroll.read',
  PAYROLL_WRITE: 'payroll.write',

  // ── Marketplace ─────────────────────────────────────────────────────
  MARKETPLACE_READ: 'marketplace.read',
  MARKETPLACE_WRITE: 'marketplace.write',
  MARKETPLACE_PUBLISH: 'marketplace.publish',

  // ── Plateforme (scope = platform) ───────────────────────────────────
  PLATFORM_MANAGE_USERS: 'platform.manage_users',
  PLATFORM_MANAGE_REFERENCES: 'platform.manage_references',
  PLATFORM_VALIDATE_RULES: 'platform.validate_rules',
  PLATFORM_HANDLE_SUPPORT: 'platform.handle_support',
  PLATFORM_READ_AUDIT: 'platform.read_audit',
  PLATFORM_MANAGE_ANOMALIES: 'platform.manage_anomalies',
  PLATFORM_MANAGE_INTEGRATIONS: 'platform.manage_integrations',
  PLATFORM_REVIEW_APPS: 'platform.review_apps',
  PLATFORM_MANAGE_MARKETPLACE: 'platform.manage_marketplace',
} as const;

/**
 * Type union des codes de permission (`'organization.read' | 'members.read' | …`).
 *
 * ⚠️ **Utiliser ce type partout** — `PermissionGate`, `usePermissions()`,
 *    `<RoleForm />`, filtres de menu. Jamais `string` (perte du
 *    compile-time safety).
 */
export type PermissionCode = (typeof PERMISSION)[keyof typeof PERMISSION];

// ════════════════════════════════════════════════════════════════════════════
// SCOPES — séparation organisation / plateforme
// ════════════════════════════════════════════════════════════════════════════

/**
 * Scope d'une permission (aligné sur `permissions.scope_kind` DB).
 *
 * - `organization` : permission applicable dans le contexte d'une org
 *   (`ctx.organizationIds` — RLS applique `organization_id = ANY(...)`).
 * - `platform` : permission plateforme (administrateurs GUC — accès aux
 *   outils `platform/*`, pas de données métier).
 *
 * ⚠️ **Un utilisateur peut avoir les deux** — un platform_admin GUC qui
 *    est aussi org_owner d'une organisation cumule ses permissions
 *    plateforme ET ses permissions org. `v_user_effective_permissions`
 *    filtre par contexte (org courante vs plateforme).
 */
export type PermissionScope = 'organization' | 'platform';

// ════════════════════════════════════════════════════════════════════════════
// GROUPES — découpage sémantique pour l'affichage UI
// ════════════════════════════════════════════════════════════════════════════

/**
 * Groupes de permissions pour l'UI (14 catégories).
 *
 * ⚠️ **Ce groupement est arbitraire** (propre au frontend, pas à la DB).
 *    Il structure l'affichage dans `<RoleForm />` : accordéons par
 *    catégorie (« Comptabilité », « Fiscalité », « Marketplace »…).
 *
 * ⚠️ **`platform`** est le seul groupe homogène (toutes les permissions
 *    sont scope=`platform`). Les 13 autres groupes sont scope=`organization`.
 */
export const PERMISSION_GROUP = {
  ORGANIZATION: 'organization',
  MEMBERS: 'members',
  ACCOUNTING: 'accounting',
  PARTIES: 'parties',
  DOCUMENTS: 'documents',
  INVOICES: 'invoices',
  TAX: 'tax',
  DECLARATIONS: 'declarations',
  PAYMENTS: 'payments',
  AUDIT: 'audit',
  INTEGRATIONS: 'integrations',
  PAYROLL: 'payroll',
  MARKETPLACE: 'marketplace',
  PLATFORM: 'platform',
} as const;

/**
 * Type union des clés de groupe (`'organization' | 'members' | …`).
 */
export type PermissionGroup = (typeof PERMISSION_GROUP)[keyof typeof PERMISSION_GROUP];

/**
 * Métadonnées par groupe (label UI, description, icône, ordre d'affichage).
 *
 * ⚠️ **Ordre d'affichage** = ordre de déclaration (les objets JS gardent
 *    l'ordre d'insertion). `organization` en premier (fondamental),
 *    `platform` en dernier (avancé).
 *
 * ⚠️ **`icon`** — nom d'icône Lucide (`lucide-react`), résolu par
 *    `<RoleForm />` via un mapping dans `components/common/icon.tsx`.
 *    Un nom invalide → icône par défaut (`CircleHelp`). Ne PAS mettre
 *    d'URL SVG ici — juste un identifiant stable.
 */
export const PERMISSION_GROUPS = {
  organization: {
    label: 'Organisation',
    description: "Profil et paramètres de l'organisation",
    icon: 'Building2',
    order: 1,
  },
  members: {
    label: 'Membres',
    description: 'Collaborateurs et leurs accès',
    icon: 'Users',
    order: 2,
  },
  accounting: {
    label: 'Comptabilité',
    description: 'Écritures de trésorerie et clôtures',
    icon: 'BookOpen',
    order: 3,
  },
  parties: {
    label: 'Tiers',
    description: 'Clients et fournisseurs',
    icon: 'Handshake',
    order: 4,
  },
  documents: {
    label: 'Documents',
    description: 'Pièces justificatives',
    icon: 'FileText',
    order: 5,
  },
  invoices: {
    label: 'Facturation',
    description: 'Devis, factures, avoirs',
    icon: 'Receipt',
    order: 6,
  },
  tax: {
    label: 'Fiscalité',
    description: 'Obligations et calculs fiscaux',
    icon: 'Landmark',
    order: 7,
  },
  declarations: {
    label: 'Déclarations',
    description: 'Dossiers de déclaration fiscale',
    icon: 'Send',
    order: 8,
  },
  payments: {
    label: 'Paiements',
    description: 'Encaissements et décaissements',
    icon: 'CreditCard',
    order: 9,
  },
  audit: {
    label: 'Audit',
    description: "Journal d'audit de l'organisation",
    icon: 'ShieldCheck',
    order: 10,
  },
  integrations: {
    label: 'Intégrations',
    description: 'Applications et connecteurs externes',
    icon: 'Plug',
    order: 11,
  },
  payroll: {
    label: 'Paie',
    description: 'Personnel et paies',
    icon: 'Wallet',
    order: 12,
  },
  marketplace: {
    label: 'Marketplace',
    description: 'Catalogue et vitrine publique',
    icon: 'Store',
    order: 13,
  },
  platform: {
    label: 'Plateforme',
    description: 'Outils administrateur GUC',
    icon: 'Crown',
    order: 14,
  },
} as const satisfies Record<
  PermissionGroup,
  { label: string; description: string; icon: string; order: number }
>;

// ════════════════════════════════════════════════════════════════════════════
// ARRAYS PAR SCOPE — faciles à itérer
// ════════════════════════════════════════════════════════════════════════════

/**
 * Toutes les permissions **scope=`organization`** (31 codes).
 *
 * Utilisé par `<RoleForm />` (rôles org) — n'affiche PAS les permissions
 * plateforme (un org_admin ne peut pas assigner `platform.manage_users`
 * à un membre).
 */
export const ORGANIZATION_PERMISSIONS = [
  PERMISSION.ORGANIZATION_READ,
  PERMISSION.ORGANIZATION_UPDATE,
  PERMISSION.MEMBERS_READ,
  PERMISSION.MEMBERS_MANAGE,
  PERMISSION.ACCOUNTING_READ,
  PERMISSION.ACCOUNTING_WRITE,
  PERMISSION.ACCOUNTING_VALIDATE,
  PERMISSION.ACCOUNTING_CORRECT,
  PERMISSION.ACCOUNTING_CLOSE_PERIOD,
  PERMISSION.PARTIES_READ,
  PERMISSION.PARTIES_WRITE,
  PERMISSION.DOCUMENTS_READ,
  PERMISSION.DOCUMENTS_WRITE,
  PERMISSION.INVOICES_READ,
  PERMISSION.INVOICES_WRITE,
  PERMISSION.INVOICES_ISSUE,
  PERMISSION.TAX_READ,
  PERMISSION.TAX_CALCULATE,
  PERMISSION.DECLARATIONS_READ,
  PERMISSION.DECLARATIONS_PREPARE,
  PERMISSION.DECLARATIONS_APPROVE,
  PERMISSION.DECLARATIONS_SUBMIT,
  PERMISSION.PAYMENTS_READ,
  PERMISSION.PAYMENTS_INITIATE,
  PERMISSION.AUDIT_READ,
  PERMISSION.INTEGRATIONS_MANAGE,
  PERMISSION.PAYROLL_READ,
  PERMISSION.PAYROLL_WRITE,
  PERMISSION.MARKETPLACE_READ,
  PERMISSION.MARKETPLACE_WRITE,
  PERMISSION.MARKETPLACE_PUBLISH,
] as const satisfies readonly PermissionCode[];

/** Union type des permissions org-scoped. */
export type OrganizationPermissionCode = (typeof ORGANIZATION_PERMISSIONS)[number];

/**
 * Toutes les permissions **scope=`platform`** (9 codes).
 *
 * Utilisé par `<PlatformRoleForm />` (assignation de rôles plateforme —
 * réservée aux `platform_admin`).
 */
export const PLATFORM_PERMISSIONS = [
  PERMISSION.PLATFORM_MANAGE_USERS,
  PERMISSION.PLATFORM_MANAGE_REFERENCES,
  PERMISSION.PLATFORM_VALIDATE_RULES,
  PERMISSION.PLATFORM_HANDLE_SUPPORT,
  PERMISSION.PLATFORM_READ_AUDIT,
  PERMISSION.PLATFORM_MANAGE_ANOMALIES,
  PERMISSION.PLATFORM_MANAGE_INTEGRATIONS,
  PERMISSION.PLATFORM_REVIEW_APPS,
  PERMISSION.PLATFORM_MANAGE_MARKETPLACE,
] as const satisfies readonly PermissionCode[];

/** Union type des permissions plateforme. */
export type PlatformPermissionCode = (typeof PLATFORM_PERMISSIONS)[number];

// ════════════════════════════════════════════════════════════════════════════
// MÉTADONNÉES — descriptions (miroir du seed DB)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Description d'affichage par code de permission.
 *
 * ⚠️ **Descriptions EXACTES du seed `001_reference_data.sql`** — le
 *    backend les retourne via `GET /v1/access/permissions`. Pour
 *    éviter une divergence (traduction mise à jour côté DB mais pas
 *    côté frontend), ce fichier est un **fallback statique** (SSR
 *    initial, tests). En runtime, préférer la réponse API
 *    (`usePermissions()` — fetch `/v1/access/permissions`) qui est
 *    toujours à jour.
 *
 * ⚠️ **Pas de `label` séparé** — le backend ne stocke pas de label
 *    (seulement une `description`). Les labels courts (« Consulter »,
 *    « Modifier ») sont dérivés du code (dernier segment après le `.`)
 *    par `getPermissionLabel()` (fonction ci-dessous).
 */
export const PERMISSION_DESCRIPTIONS: Record<PermissionCode, string> = {
  [PERMISSION.ORGANIZATION_READ]: "Consulter le profil et les paramètres de l'organisation",
  [PERMISSION.ORGANIZATION_UPDATE]: "Modifier le profil et les paramètres de l'organisation",
  [PERMISSION.MEMBERS_READ]: 'Consulter les membres et leurs accès',
  [PERMISSION.MEMBERS_MANAGE]: 'Inviter, modifier et révoquer des membres',
  [PERMISSION.ACCOUNTING_READ]: 'Consulter les opérations comptables',
  [PERMISSION.ACCOUNTING_WRITE]: "Créer et modifier des brouillons d'opérations",
  [PERMISSION.ACCOUNTING_VALIDATE]: 'Valider des opérations',
  [PERMISSION.ACCOUNTING_CORRECT]: 'Corriger ou annuler des opérations validées',
  [PERMISSION.ACCOUNTING_CLOSE_PERIOD]: 'Clôturer une période comptable',
  [PERMISSION.PARTIES_READ]: 'Consulter clients et fournisseurs',
  [PERMISSION.PARTIES_WRITE]: 'Créer et modifier clients et fournisseurs',
  [PERMISSION.DOCUMENTS_READ]: 'Consulter les pièces justificatives',
  [PERMISSION.DOCUMENTS_WRITE]: 'Déposer et rattacher des pièces justificatives',
  [PERMISSION.INVOICES_READ]: 'Consulter devis, factures et avoirs',
  [PERMISSION.INVOICES_WRITE]: 'Créer et modifier des brouillons de factures',
  [PERMISSION.INVOICES_ISSUE]: 'Émettre, envoyer et annuler des factures',
  [PERMISSION.TAX_READ]: 'Consulter obligations et estimations',
  [PERMISSION.TAX_CALCULATE]: 'Lancer un calcul fiscal',
  [PERMISSION.DECLARATIONS_READ]: 'Consulter les dossiers de déclaration',
  [PERMISSION.DECLARATIONS_PREPARE]: 'Préparer un dossier de déclaration',
  [PERMISSION.DECLARATIONS_APPROVE]: 'Approuver un dossier de déclaration',
  [PERMISSION.DECLARATIONS_SUBMIT]: "Demander la transmission d'une déclaration",
  [PERMISSION.PAYMENTS_READ]: 'Consulter les paiements et reçus',
  [PERMISSION.PAYMENTS_INITIATE]: 'Initier un paiement',
  [PERMISSION.AUDIT_READ]: "Consulter le journal d'audit de l'organisation",
  [PERMISSION.INTEGRATIONS_MANAGE]:
    'Installer, configurer et désinstaller des applications et ' + "connecteurs de l'organisation",
  [PERMISSION.PAYROLL_READ]: 'Consulter le registre du personnel et les paies',
  [PERMISSION.PAYROLL_WRITE]: 'Saisir et finaliser les paies',
  [PERMISSION.MARKETPLACE_READ]:
    "Consulter le catalogue, les catégories et les attributs de l'organisation",
  [PERMISSION.MARKETPLACE_WRITE]:
    'Créer et modifier le catalogue (produits, catégories, attributs, images)',
  [PERMISSION.MARKETPLACE_PUBLISH]: "Publier ou dépublier l'organisation dans la marketplace",
  [PERMISSION.PLATFORM_MANAGE_USERS]: 'Gérer les comptes utilisateurs et leur état',
  [PERMISSION.PLATFORM_MANAGE_REFERENCES]: 'Gérer les référentiels non fiscaux',
  [PERMISSION.PLATFORM_VALIDATE_RULES]: 'Valider les jeux de règles fiscales',
  [PERMISSION.PLATFORM_HANDLE_SUPPORT]: "Traiter les demandes d'assistance (données masquées)",
  [PERMISSION.PLATFORM_READ_AUDIT]: "Consulter le journal d'audit de la plateforme",
  [PERMISSION.PLATFORM_MANAGE_ANOMALIES]: 'Traiter les anomalies signalées',
  [PERMISSION.PLATFORM_MANAGE_INTEGRATIONS]: "Configurer les connexions d'intégration",
  [PERMISSION.PLATFORM_REVIEW_APPS]: 'Examiner, publier et suspendre les applications du catalogue',
  [PERMISSION.PLATFORM_MANAGE_MARKETPLACE]:
    'Mettre en avant ou retirer des organisations de la marketplace',
};

// ════════════════════════════════════════════════════════════════════════════
// RÔLES — codes et métadonnées (miroir du seed DB)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Catalogue des codes de rôle (système).
 *
 * ⚠️ **Rôles système uniquement** — les rôles CUSTOM (créés par un
 *    org_admin avec `members.manage`) ont un `code` généré à la volée
 *    (UUID ou slug user-defined). Ce catalogue couvre uniquement les
 *    9 rôles seedés par `001_reference_data.sql`.
 *
 * ⚠️ **Sync DB** — un rôle retiré en DB doit être retiré ici. Un
 *    décalage afficherait un label orphelin (rôle dans l'UI, absent
 *    de l'API → 404 au clic).
 */
export const ROLE = {
  // ── Organisation ────────────────────────────────────────────────────
  ORG_OWNER: 'org_owner',
  ORG_ADMIN: 'org_admin',
  ACCOUNTANT: 'accountant',
  PREPARER: 'preparer',
  APPROVER: 'approver',
  VIEWER: 'viewer',

  // ── Plateforme ──────────────────────────────────────────────────────
  PLATFORM_ADMIN: 'platform_admin',
  RULES_VALIDATOR: 'rules_validator',
  SUPPORT_AGENT: 'support_agent',
} as const;

/** Type union des codes de rôle système. */
export type RoleCode = (typeof ROLE)[keyof typeof ROLE];

/**
 * Métadonnées par rôle (label UI, scope, description).
 *
 * ⚠️ **Pas de permissions listées ici** — les permissions effectives
 *    d'un rôle sont définies dans `role_permissions` (DB) et exposées
 *    via `GET /v1/access/roles/:id/permissions`. Hardcoder les
 *    permissions d'un rôle côté frontend créerait un risque de
 *    divergence (admin ajoute une permission en DB, l'UI affiche
 *    toujours l'ancien set).
 *
 * ⚠️ **`isSystem`** — toujours `true` dans ce catalogue (rôles seedés).
 *    Pour les rôles custom, `isSystem=false` et `code` est dynamique.
 */
export const ROLE_METADATA = {
  [ROLE.ORG_OWNER]: {
    label: 'Propriétaire / représentant',
    scope: 'organization' as const,
    isSystem: true,
    description:
      'Toutes les permissions sur l’organisation, y compris la clôture ' +
      'de période et la révocation des membres. Ne peut pas être retiré ' +
      '(garanti par trigger DB).',
  },
  [ROLE.ORG_ADMIN]: {
    label: "Administrateur de l'organisation",
    scope: 'organization' as const,
    isSystem: true,
    description:
      'Toutes les permissions sauf `declarations.submit` et ' +
      '`payments.initiate` (séparation des pouvoirs — l’admin prépare, ' +
      'mais ne soumet ni ne paie).',
  },
  [ROLE.ACCOUNTANT]: {
    label: 'Comptable / mandataire',
    scope: 'organization' as const,
    isSystem: true,
    description:
      'Comptabilité, facturation, fiscalité et marketplace. Peut clôturer ' +
      'une période et publier dans la marketplace.',
  },
  [ROLE.PREPARER]: {
    label: 'Collaborateur préparateur',
    scope: 'organization' as const,
    isSystem: true,
    description:
      'Prépare les écritures et déclarations. Ne peut ni valider, ni ' + 'soumettre, ni publier.',
  },
  [ROLE.APPROVER]: {
    label: 'Approbateur',
    scope: 'organization' as const,
    isSystem: true,
    description:
      'Approuve les déclarations préparées par un tiers (principe des ' +
      'quatre yeux). Lecture seule sur le reste.',
  },
  [ROLE.VIEWER]: {
    label: 'Lecture seule',
    scope: 'organization' as const,
    isSystem: true,
    description:
      'Toutes les permissions `*.read` sauf `audit.read`. Utile pour ' +
      'un inspecteur externe ou un comptable junior.',
  },
  [ROLE.PLATFORM_ADMIN]: {
    label: 'Administrateur GUC',
    scope: 'platform' as const,
    isSystem: true,
    description:
      'Tous les outils plateforme sauf `platform.validate_rules` et ' +
      '`platform.handle_support` (séparation des pouvoirs).',
  },
  [ROLE.RULES_VALIDATOR]: {
    label: 'Validateur de règles fiscales',
    scope: 'platform' as const,
    isSystem: true,
    description:
      'Valide les jeux de règles fiscales (`platform.validate_rules` ' +
      'uniquement). Rôle hautement sensible — deux personnes requises ' +
      'pour valider un jeu.',
  },
  [ROLE.SUPPORT_AGENT]: {
    label: 'Agent de support',
    scope: 'platform' as const,
    isSystem: true,
    description:
      'Traite les demandes d’assistance (`platform.handle_support`). ' +
      'Accès aux données masquées (`v_support_tickets_masked`).',
  },
} as const satisfies Record<
  RoleCode,
  {
    label: string;
    scope: PermissionScope;
    isSystem: boolean;
    description: string;
  }
>;

// ════════════════════════════════════════════════════════════════════════════
// HELPERS — type guards et utilitaires purs (pas de runtime checks)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Vérifie qu'une string est un code de permission valide (type guard).
 *
 * ⚠️ **Ne vérifie PAS les droits de l'utilisateur** — c'est un
 *    validateur syntaxique, pas d'autorisation. Utilisé pour narrow un
 *    `string` (données API non typées) vers `PermissionCode`.
 *
 * ⚠️ **Utiliser `hasPermission()` (lib/auth/permissions.ts) pour
 *    l'autorisation réelle** — ce helper est un passe-plat.
 *
 * @param value - String quelconque (ex. payload API, query string).
 * @returns `true` si `value` est un des 40 codes connus (narrow type).
 *
 * @example
 *   const perms: string[] = await fetchPermissions();
 *   const typed = perms.filter(isPermission); // PermissionCode[]
 */
export function isPermission(value: string): value is PermissionCode {
  return (
    (ORGANIZATION_PERMISSIONS as readonly string[]).includes(value) ||
    (PLATFORM_PERMISSIONS as readonly string[]).includes(value)
  );
}

/**
 * Vérifie qu'une permission est **plateforme** (`platform.*`).
 *
 * @example
 *   if (isPlatformPermission(code)) {
 *     // code: PlatformPermissionCode
 *   }
 */
export function isPlatformPermission(code: string): code is PlatformPermissionCode {
  return (PLATFORM_PERMISSIONS as readonly string[]).includes(code);
}

/**
 * Vérifie qu'une permission est **organisation** (scope=`organization`).
 *
 * @example
 *   if (isOrganizationPermission(code)) {
 *     // code: OrganizationPermissionCode
 *   }
 */
export function isOrganizationPermission(code: string): code is OrganizationPermissionCode {
  return (ORGANIZATION_PERMISSIONS as readonly string[]).includes(code);
}

/**
 * Retourne le groupe UI d'une permission donnée.
 *
 * ⚠️ **Mapping statique** — un code non listé retourne `'organization'`
 *    (fallback sécurité). Ne PAS laisser passer des permissions
 *    inconnues dans l'UI — préférer un comportement fail-safe côté
 *    `<PermissionGate>` (`hasPermission` retourne `false` pour les
 *    codes inconnus).
 *
 * @param code - Code de permission (typé ou string).
 * @returns Clé de groupe (`organization`, `accounting`, `marketplace`…).
 *
 * @example
 *   getPermissionGroup('accounting.write')  // 'accounting'
 *   getPermissionGroup('platform.manage_users')  // 'platform'
 */
export function getPermissionGroup(code: PermissionCode): PermissionGroup {
  // Chaque préfixe est matché à son groupe — ordre = du plus long au plus court.
  if (code.startsWith('platform.')) return PERMISSION_GROUP.PLATFORM;
  if (code.startsWith('marketplace.')) return PERMISSION_GROUP.MARKETPLACE;
  if (code.startsWith('payroll.')) return PERMISSION_GROUP.PAYROLL;
  if (code.startsWith('integrations.')) return PERMISSION_GROUP.INTEGRATIONS;
  if (code.startsWith('audit.')) return PERMISSION_GROUP.AUDIT;
  if (code.startsWith('payments.')) return PERMISSION_GROUP.PAYMENTS;
  if (code.startsWith('declarations.')) return PERMISSION_GROUP.DECLARATIONS;
  if (code.startsWith('tax.')) return PERMISSION_GROUP.TAX;
  if (code.startsWith('invoices.')) return PERMISSION_GROUP.INVOICES;
  if (code.startsWith('documents.')) return PERMISSION_GROUP.DOCUMENTS;
  if (code.startsWith('parties.')) return PERMISSION_GROUP.PARTIES;
  if (code.startsWith('accounting.')) return PERMISSION_GROUP.ACCOUNTING;
  if (code.startsWith('members.')) return PERMISSION_GROUP.MEMBERS;
  return PERMISSION_GROUP.ORGANIZATION;
}

/**
 * Retourne le libellé court d'une permission (dérivé du code).
 *
 * ⚠️ **Dérivation dynamique** — pas de table de labels à maintenir.
 *    Le libellé est le dernier segment après `.` (`accounting.write` →
 *    `write`), capitalisé (`Write`). Les labels enrichis (ex.
 *    « Écrire ») viennent de la table i18n (`permissions.actions.write`).
 *
 *    Utiliser `t(getPermissionLabelKey(code))` pour la version traduite.
 *
 * @example
 *   getPermissionAction('accounting.write')  // 'write'
 *   getPermissionAction('platform.manage_users')  // 'manage_users'
 */
export function getPermissionAction(code: PermissionCode): string {
  const [, action] = code.split('.');
  return action ?? code;
}

/**
 * Retourne le domaine d'une permission (premier segment du code).
 *
 * @example
 *   getPermissionDomain('accounting.write')  // 'accounting'
 *   getPermissionDomain('platform.manage_users')  // 'platform'
 */
export function getPermissionDomain(code: PermissionCode): string {
  const [domain] = code.split('.');
  return domain ?? code;
}

/**
 * Filtre une liste de permissions par scope.
 *
 * Utile pour `<RoleForm />` (affiche uniquement les permissions org) et
 * `<PlatformRoleForm />` (uniquement plateforme).
 *
 * @example
 *   const orgOnly = filterPermissionsByScope(assigned, 'organization');
 */
export function filterPermissionsByScope(
  codes: readonly PermissionCode[],
  scope: PermissionScope,
): readonly PermissionCode[] {
  return codes.filter((code) =>
    scope === 'platform' ? isPlatformPermission(code) : isOrganizationPermission(code),
  );
}

/**
 * Filtre une liste de permissions par groupe.
 *
 * @example
 *   const accountingPerms = filterPermissionsByGroup(assigned, 'accounting');
 */
export function filterPermissionsByGroup(
  codes: readonly PermissionCode[],
  group: PermissionGroup,
): readonly PermissionCode[] {
  return codes.filter((code) => getPermissionGroup(code) === group);
}
