/**
 * Rôle : **Helpers de vérification de permissions** côté UI — fonctions
 * pures et helpers session-aware. **Jamais frontière de sécurité** — le
 * vrai contrôle est fait côté backend (RLS PostgreSQL + guards NestJS).
 * Ces helpers servent UNIQUEMENT à :
 *
 *   - filtrer l'affichage (cacher les boutons/liens non autorisés) ;
 *   - router vers la bonne page (redirect si permission manquante) ;
 *   - typesafety (`PermissionCode` union partout).
 *
 * ⚠️ **Ne JAMAIS s'appuyer sur ces helpers pour l'autorisation réelle** —
 *    un utilisateur malveillant peut appeler l'API directement en
 *    contournant le frontend. Le backend DOIT refuser (403) ce que le
 *    frontend masque. Règle : **« cacher n'est pas protéger »**.
 *
 * ⚠️ **Set<PermissionCode> vs Set<string>** — on type fortement avec
 *    `PermissionCode` (union littérale) pour :
 *      - l'autocomplete dans `hasPermission(perms, 'accounting.write')` ;
 *      - le refus au compile-time d'un code invalide (`'accnting.wrte'`
 *        → erreur TS) ;
 *      - la robustesse au refactor (`PERMISSION.ACCOUNTING_WRITE` →
 *        renommage propagé partout).
 *
 * ⚠️ **Filtrage runtime** — `session.getOrgPermissions` filtre déjà
 *    les codes backend via `isPermission()`. Ces helpers n'ont PAS à
 *    re-filtrer (Set est déjà typé `PermissionCode`).
 *
 * ⚠️ **`hasOrgPermission` — async + cache** — cette fonction fait un
 *    appel backend (via `getOrgPermissions` cache) si la session ne
 *    contient pas déjà les perms. Préférer `getOrgPermissions` + checks
 *    synchrones quand plusieurs permissions sont testées sur la même
 *    page (1 seul fetch backend au lieu de N).
 *
 * Dépend de :
 *   - `@/lib/constants/permissions` (`PermissionCode`)
 *   - `@/lib/auth/session` (`Session`, `getOrgPermissions`)
 *
 * Utilisé par :
 *   - `components/common/permission-gate.tsx` — `<PermissionGate permission={…}>`
 *   - `components/layout/app-sidebar.tsx` — filtrer les items de menu
 *   - `app/[locale]/(app)/o/[organizationId]/`**`/page.tsx` — guards inline
 *   - `features/*/ `hooks`; /*.ts` — conditions de fetch (désactiver si pas
 *     la perm)
 *   - `hooks/use-permissions.ts` — Context de permissions côté client
 *
 * Migrations d'origine : aucune (helpers purs — les données viennent
 * des tables `permissions`, `role_permissions`, `access_grants`).
 */

import { type PermissionCode } from '@/lib/constants/permissions';

import { getOrgPermissions, type Session } from './session';

// ════════════════════════════════════════════════════════════════════════════
// PURE HELPERS (synchrones)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Vérifie qu'UNE permission est accordée.
 *
 * @param perms - Set de permissions effectives (`getOrgPermissions`).
 * @param code - Code de permission (`PERMISSION.INVOICES_WRITE`).
 *
 * @example
 *   const perms = await getOrgPermissions(orgId);
 *   if (hasPermission(perms, PERMISSION.INVOICES_WRITE)) {
 *     return <NewInvoiceButton />;
 *   }
 *   return null;
 */
export function hasPermission(perms: ReadonlySet<PermissionCode>, code: PermissionCode): boolean {
  return perms.has(code);
}

/**
 * Vérifie qu'AU MOINS UNE permission est accordée (OU logique).
 *
 * @param perms - Set de permissions.
 * @param codes - Liste de codes à tester.
 *
 * @example
 *   // Afficher le bouton si user a write OU issue
 *   const canMutateInvoices = hasAnyPermission(perms, [
 *     PERMISSION.INVOICES_WRITE,
 *     PERMISSION.INVOICES_ISSUE,
 *   ]);
 */
export function hasAnyPermission(
  perms: ReadonlySet<PermissionCode>,
  codes: readonly PermissionCode[],
): boolean {
  return codes.some((c) => perms.has(c));
}

/**
 * Vérifie que TOUTES les permissions sont accordées (ET logique).
 *
 * @param perms - Set de permissions.
 * @param codes - Liste de codes à tester.
 *
 * @example
 *   // Le bouton "Publier" exige write ET publish
 *   const canPublish = hasAllPermissions(perms, [
 *     PERMISSION.MARKETPLACE_WRITE,
 *     PERMISSION.MARKETPLACE_PUBLISH,
 *   ]);
 */
export function hasAllPermissions(
  perms: ReadonlySet<PermissionCode>,
  codes: readonly PermissionCode[],
): boolean {
  return codes.every((c) => perms.has(c));
}

// ════════════════════════════════════════════════════════════════════════════
// SESSION-AWARE HELPERS (async, cache)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Vérifie qu'une permission est accordée dans une organisation —
 * **fetch backend si pas déjà en cache**.
 *
 * ⚠️ **Async + cache** — utilise `getOrgPermissions` (cached par
 *    `(orgId, locale)`). Si la même page appelle `hasOrgPermission`
 *    pour 3 permissions, 3 appels `getOrgPermissions` → 1 seul HTTP
 *    (déduplication `React.cache`). Mais préférer :
 *
 *    ```ts
 *    const perms = await getOrgPermissions(orgId); // 1 fetch
 *    const a = hasPermission(perms, 'accounting.write'); // sync
 *    const b = hasPermission(perms, 'accounting.read');  // sync
 *    ```
 *
 * @param organizationId - UUID de l'organisation.
 * @param code - Code de permission.
 * @param locale - Locale d'affichage.
 *
 * @example Guard inline dans une Server Action
 *   ```ts
 *   export async function createInvoice(data: CreateInvoiceInput) {
 *     'use server';
 *     const ok = await hasOrgPermission(data.organizationId, PERMISSION.INVOICES_WRITE);
 *     if (!ok) throw new Error('Forbidden');
 *     return serverRequest('/v1/invoicing/invoices', { method: 'POST', body: data });
 *   }
 *   ```
 */
export async function hasOrgPermission(
  organizationId: string,
  code: PermissionCode,
  locale?: string,
): Promise<boolean> {
  const perms = await getOrgPermissions(organizationId, locale);
  return perms.has(code);
}

// ════════════════════════════════════════════════════════════════════════════
// ORGANISATION KIND HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Type union des `kind` d'appartenance à une organisation.
 * Alias local de `SessionOrganization['kind']` pour la lisibilité.
 */
export type SessionOrganizationKind = Session['organizations'][number]['kind'];

/**
 * Vérifie que l'utilisateur est **staff** (membre backoffice) d'une org.
 *
 * ⚠️ **Utile pour router** — un user staff accède à `/o/:id/dashboard`,
 *    un customer/supplier accède à `/portal/:slug`. Utiliser ce helper
 *    dans le sélecteur d'org pour rediriger au bon endroit.
 *
 * ⚠️ **Un user peut être staff ET customer** de la même org (rare mais
 *    possible). Le helper retourne `true` si AU MOINS une entrée `staff`
 *    existe.
 *
 * @param session - Session chargée (`getSession` / `requireSession`).
 * @param organizationId - UUID de l'organisation.
 *
 * @example
 *   const session = await requireSession(locale);
 *   const redirect = isStaffInOrg(session, orgId)
 *     ? orgPaths(orgId).dashboard
 *     : publicPaths.portalOrg(session.organizations.find(o => o.id === orgId)!.slug);
 */
export function isStaffInOrg(session: Session, organizationId: string): boolean {
  return session.organizations.some((o) => o.id === organizationId && o.kind === 'staff');
}

/**
 * Vérifie que l'utilisateur est **client ou fournisseur** d'une org.
 *
 * @param session - Session chargée.
 * @param organizationId - UUID de l'organisation.
 */
export function isCustomerInOrg(session: Session, organizationId: string): boolean {
  return session.organizations.some(
    (o) => o.id === organizationId && (o.kind === 'customer' || o.kind === 'supplier'),
  );
}

/**
 * Retourne tous les `kind` d'appartenance pour une org donnée.
 *
 * ⚠️ **Retourne un tableau** — un user peut avoir plusieurs entrées
 *    (`staff` + `customer` + `supplier`). Dédupliqué par `Set` interne.
 *
 * @example
 *   getOrgKinds(session, orgId); // ['staff'] ou ['staff', 'customer']
 */
export function getOrgKinds(session: Session, organizationId: string): SessionOrganizationKind[] {
  const kinds = new Set<SessionOrganizationKind>();
  for (const o of session.organizations) {
    if (o.id === organizationId) {
      kinds.add(o.kind);
    }
  }
  return [...kinds];
}
