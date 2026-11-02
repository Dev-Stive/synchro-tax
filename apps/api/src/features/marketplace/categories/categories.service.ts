/**
 * Rôle : Service **HTTP-facing** des catégories hiérarchiques de produits.
 * Mappe `CategoryRow → CategoryResponse` (plates) et
 * `CategoryNodeRow → CategoryNode` (arbre), 404 uniformes, plus **deux
 * invariants métier** :
 *
 *   1. **`update` — cycle detection** — quand `parentId` est fourni et
 *      non-null, `wouldCreateCycle()` est appelé **AVANT** l'UPDATE.
 *      Aucune protection DB contre les cycles (contrairement au
 *      self-parent, bloqué par le CHECK `product_categories_no_self_parent`).
 *      Cycle détecté → **422 `categories.cycle_detected`**.
 *
 *   2. **`softDisable` — 404 vs 409** — le repo retourne `null` en cas
 *      d'introuvable OU déjà désactivé (indistinguable). Le service fetch
 *      la row pour distinguer **404 `categories.not_found`** de **409
 *      `categories.already_disabled`**. Sur happy path, 1 seul UPDATE
 *      (1 round-trip).
 *
 * ⚠️ **`requireOrgId` — uniquement sur `create`** — seule méthode qui a
 *    besoin de l'UUID de l'organisation cible (passé explicitement au
 *    repo pour l'INSERT). Toutes les autres (`findById`, `list`,
 *    `update`, `softDisable`, `findTree`) reposent sur la RLS
 *    `product_categories_org_isolation` qui filtre automatiquement par
 *    `app.organization_ids`.
 *
 * ⚠️ **`create` — PAS de cycle check** — la catégorie n'existe pas
 *    encore, elle ne peut pas être son propre ancêtre. Le `parentId`
 *    fourni pointe vers une catégorie existante. Pas de cycle possible.
 *    Le seul risque est une FK composite violation (parentId d'une
 *    autre org) → 23503 → 409 filtre global.
 *
 * ⚠️ **`update` — cycle check UNIQUEMENT si `parentId` fourni** :
 *      - `parentId === undefined` (absent) → pas de cycle check,
 *        UPDATE direct (ex. PATCH name seul).
 *      - `parentId === null` (promotion en racine) → pas de cycle
 *        check (une racine n'a pas d'ancêtre).
 *      - `parentId === <uuid>` (reparenting) → cycle check obligatoire.
 *    Le check est **AVANT** l'UPDATE (le cycle corromprait l'arbre même
 *    si PostgreSQL l'accepte).
 *
 * ⚠️ **`findTree` — construction de l'arbre en 2 passes** — le repo
 *    retourne une liste plate (depth, sort_order, name, id) où chaque
 *    parent apparaît **avant** ses enfants. Le service :
 *      1. **Pass 1** — crée un `Map<id, CategoryNode>` en parcourant
 *         la liste plate (chaque nœud a `children: []`).
 *      2. **Pass 2** — attache chaque nœud à son parent (`byId.get`)
 *         ou le pousse dans `roots` si `parentId === null`.
 *    Complexité O(n). Pas de tri supplémentaire (la liste plate est
 *    déjà triée par `(depth, sort_order, name, id)`).
 *
 * ⚠️ **Pas de méthode publique (marketplace)** — les catégories n'ont
 *    **aucun endpoint public direct**. Le client public les consomme
 *    via `v_public_catalog_items.categoryCode` /
 *    `categoryName` / `categoryImageUrl` (agrégés par la vue). Aucune
 *    méthode `listPublic` / `findPublic` dans ce service.
 *
 * ⚠️ **`softDisable` ne casse PAS la hiérarchie** — les sous-catégories
 *    actives restent attachées à leur parent désactivé. Conséquence :
 *    dans `findTree` avec `includeInactive = false`, la branche entière
 *    devient invisible (l'anchor filtre les racines inactives, la
 *    récursion ne remonte plus). Les sous-catégories restent lisibles
 *    via `list({ parentId })` (flat, avec `isActive: true`). Décision
 *    métier V1 : pas de cascade, pas de warning.
 *
 * ⚠️ **Pas de use-case pour le CRUD catégories** — l'orchestration
 *    (validation Zod, mapping, 404, cycle check) reste triviale. Les
 *    use-cases dédiés existent uniquement pour les workflows
 *    multi-étapes (facturation, IA). Voir README marketplace
 *    §Anti-régression.
 *
 * ⚠️ **Pas de pré-check `code` unicité** — la DB tranche via l'index
 *    partiel `(organization_id, code)`. Un doublon → SQLSTATE 23505 →
 *    **409 `categories.code_taken`** via le filtre global. Éviter le
 *    SELECT redondant.
 *
 * ⚠️ **Codes d'erreur stables** (RFC 7807-like) :
 *    - `categories.not_found` (404)
 *    - `categories.already_disabled` (409)
 *    - `categories.cycle_detected` (422)
 *
 * ⚠️ **Pas de vérification user actif** — les contrôleurs sont
 *    protégés par `SessionGuard` + `OrganizationGuard` +
 *    `PermissionsGuard`. Le service fait confiance aux guards.
 *
 * ⚠️ **Pas d'audit `audit_events` ici** — l'audit est géré par les
 *    contrôleurs (best-effort). Le service se contente de `Logger.log`
 *    (observabilité) sur les writes. Pas de duplication avec le trail DB.
 *
 * ⚠️ **`code` IMMUABLE** — exclu du `UpdateCategoryDto` par construction
 *    (Zod `.strict()`). Une tentative d'override → 400 par le
 *    `ZodValidationPipe`. Changer un `code` casserait les références
 *    stables (exports CSV, webhooks `invoices/issued`, règles
 *    d'automatisation).
 *
 * Dépend de :
 *   - `./categories.repository.ts` (`CategoriesRepository`,
 *     `CategoryRow`, `CategoryNodeRow`)
 *   - `./categories.dto.ts` (`CategoryResponse`, `CategoryNode`,
 *     `CategoryTreeResponseDto`, `CreateCategoryDto`,
 *     `GetCategoryTreeQuery`, `ListCategoriesQuery`,
 *     `ListCategoriesResponseDto`, `UpdateCategoryDto`)
 *   - `../../../common/decorators/current-context.decorator.ts`
 *     (`RequestContext`)
 *   - `../../../database/tenant-context.ts` (`TenantContext`)
 *
 * Ressources DB touchées : `product_categories` (via repo).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll` (create table + CHECK)
 *   - `0021_rls_supabase_hardening` (RLS)
 *   - `0024_organization_marketplace` (utilisée par
 *     `v_public_catalog_items` via `JOIN product_categories`)
 */

import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  CategoryNode,
  CategoryResponse,
  CategoryTreeResponseDto,
  CreateCategoryDto,
  GetCategoryTreeQuery,
  ListCategoriesQuery,
  ListCategoriesResponseDto,
  UpdateCategoryDto,
} from './categories.dto';
import {
  CategoriesRepository,
  type CategoryNodeRow,
  type CategoryRow,
} from './categories.repository';

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  /**
   * @param repo Dépôt SQL de `product_categories`. Seul collaborateur
   *             du service.
   */
  constructor(private readonly repo: CategoriesRepository) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Charge une catégorie par UUID (admin org-scoped).
   *
   * ⚠️ **Inclut les catégories désactivées** — `is_active=false`
   *    retourné tel quel. L'admin veut voir l'état complet (réactivation
   *    via `update({ isActive: true })`).
   *
   * @throws NotFoundException (404, `categories.not_found`) si
   *         introuvable / hors périmètre RLS
   */
  async findById(ctx: RequestContext, id: string): Promise<CategoryResponse> {
    const row = await this.repo.findById(toTenantCtx(ctx), id);
    if (!row) throw notFoundCategory(id);
    return toResponse(row);
  }

  /**
   * Liste paginée des catégories de l'organisation, avec filtres admin.
   *
   * Tri : `(sort_order ASC, name ASC, id ASC)` — ordre éditorial.
   * Curseur 3-tuple `{so, n, i}` encodé base64url (local au module).
   *
   * ⚠️ **`parentId` — 3 états** :
   *      - `undefined` → pas de filtre (toutes)
   *      - `null` → racines uniquement
   *      - `uuid` → enfants directs
   *
   * ⚠️ **Aucun throw** — une page vide est un résultat valide.
   */
  async list(
    ctx: RequestContext,
    query: ListCategoriesQuery,
  ): Promise<ListCategoriesResponseDto> {
    const { rows, nextCursor } = await this.repo.list(toTenantCtx(ctx), query);
    return {
      items: rows.map(toResponse),
      nextCursor,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE — CREATE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une nouvelle catégorie.
   *
   * ⚠️ **`requireOrgId` — SEULE méthode avec cette garde** — la
   *    création a besoin de l'UUID cible (passé explicitement au repo
   *    pour l'INSERT). Son absence = bug câblage (OrganizationGuard
   *    manquant) → 500.
   *
   * ⚠️ **PAS de cycle check** — la catégorie n'existe pas encore, elle
   *    ne peut pas être son propre ancêtre. Le `parentId` fourni
   *    pointe vers une catégorie existante. Un self-parent
   *    (`parentId === id`) est impossible (id généré par la DB).
   *
   * ⚠️ **Pas de pré-check `code` unicité** — la DB tranche via l'index
   *    partiel. Un doublon → SQLSTATE 23505 → **409
   *    `categories.code_taken`** via le filtre global.
   *
   * @throws InternalServerErrorException (500) si `ctx.organizationId`
   *         absent (bug câblage)
   * @throws ConflictException (409) si `code` déjà pris (23505) ou
   *         `parentId` invalide cross-org (23503)
   */
  async create(
    ctx: RequestContext,
    dto: CreateCategoryDto,
  ): Promise<CategoryResponse> {
    const organizationId = requireOrgId(ctx);

    const row = await this.repo.create(toTenantCtx(ctx), organizationId, dto);

    this.logger.log(
      `Catégorie créée ` +
        `(id=${row.id}, code=${row.code}, parent=${row.parentId ?? 'null'}, ` +
        `org=${organizationId})`,
    );
    return toResponse(row);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE — UPDATE (invariant cycle detection)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Met à jour partiellement une catégorie.
   *
   * ⚠️ **Invariant métier — cycle check AVANT l'UPDATE** — quand
   *    `parentId` est fourni et non-null, `wouldCreateCycle()` est
   *    appelé **AVANT** l'UPDATE :
   *      - `parentId === undefined` → pas de check, UPDATE direct.
   *      - `parentId === null` → pas de check (promotion en racine,
   *        pas de cycle possible).
   *      - `parentId === <uuid>` → `wouldCreateCycle(id, parentId)`
   *        obligatoire. Si true → **422 `categories.cycle_detected`**.
   *
   *    Le check est AVANT l'UPDATE parce que PostgreSQL accepte les
   *    cycles (aucune contrainte DB). Un cycle créé corromprait
   *    silencieusement l'arbre (la récursion `WITH RECURSIVE` du
   *    `findTreeFlat` boucherait indéfiniment).
   *
   * ⚠️ **Le check `wouldCreateCycle` couvre aussi le self-parent**
   *    (`parentId === id`). La chaîne commence par `id`, EXISTS
   *    retourne true → 422. Le CHECK DB `product_categories_no_self_parent`
   *    offre une double protection (mais le service catch en premier).
   *
   * ⚠️ **Body vide accepté** — pas de cycle check (ni parentId, ni
   *    UPDATE). Le repo retourne l'état courant sans modifier.
   *
   * ⚠️ **`code` IMMUABLE** — exclu du `UpdateCategoryDto`. Une
   *    tentative → 400 Zod.
   *
   * ⚠️ **`parentId` invalide (cross-org)** — si `parentId` pointe vers
   *    une catégorie d'une autre org : `wouldCreateCycle` retourne
   *    `false` (RLS filtre la chaîne), puis l'UPDATE lève 23503 (FK
   *    composite `(parent_id, organization_id)`), mappé en 409 par le
   *    filtre global.
   *
   * @throws NotFoundException (404) si introuvable / autre org
   * @throws UnprocessableEntityException (422) si cycle détecté
   *         (`categories.cycle_detected`)
   * @throws ConflictException (409) si `parentId` cross-org (23503)
   */
  async update(
    ctx: RequestContext,
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryResponse> {
    const tenantCtx = toTenantCtx(ctx);

    // Cycle check — UNIQUEMENT si parentId fourni et non-null.
    // `null` = promotion en racine, pas de cycle possible.
    if (dto.parentId !== undefined && dto.parentId !== null) {
      const wouldCycle = await this.repo.wouldCreateCycle(
        tenantCtx,
        id,
        dto.parentId,
      );
      if (wouldCycle) {
        throw new UnprocessableEntityException({
          type: 'https://guc.cm/errors/unprocessable-entity',
          title: 'Cycle hiérarchique détecté',
          status: 422,
          detail:
            `Définir le parent ${dto.parentId} sur la catégorie ${id} ` +
            `créerait un cycle (le parent proposé est un descendant).`,
          code: 'categories.cycle_detected',
        });
      }
    }

    const row = await this.repo.update(tenantCtx, id, dto);
    if (!row) throw notFoundCategory(id);

    this.logger.log(
      `Catégorie mise à jour ` +
        `(id=${row.id}, code=${row.code}, org=${row.organizationId})`,
    );
    return toResponse(row);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE — SOFT-DISABLE (invariant 404 vs 409)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Désactive une catégorie (`is_active = false`).
   *
   * ⚠️ **Invariant métier — 404 vs 409** — le repo retourne `null` en
   *    cas d'introuvable OU déjà désactivé (indistinguable). On fetch
   *    la row pour distinguer :
   *      - row absente → **404 `categories.not_found`**
   *      - row présente + `is_active=false` → **409
   *        `categories.already_disabled`**
   *
   * ⚠️ **PAS de cascade sur les enfants** — les sous-catégories restent
   *    actives et attachées à leur parent désactivé. Dans `findTree`
   *    avec `includeInactive = false`, la branche entière devient
   *    invisible (les enfants perdent leur point d'ancrage).
   *    Décision métier V1 : pas de cascade, pas de warning. Les enfants
   *    restent lisibles via `list({ parentId })`.
   *
   * ⚠️ **Idempotence SQL** — la garde `AND is_active = TRUE` du repo
   *    garantit qu'un second appel n'écrase pas `updated_at`.
   *
   * ⚠️ **Réversible** — réactivation via
   *    `update({ isActive: true })`. Pas de `reactivate()` dédié.
   *
   * @throws NotFoundException (404) si introuvable / autre org
   * @throws ConflictException (409) si déjà désactivée
   *         (`categories.already_disabled`)
   */
  async softDisable(
    ctx: RequestContext,
    id: string,
  ): Promise<CategoryResponse> {
    const tenantCtx = toTenantCtx(ctx);

    const row = await this.repo.softDisable(tenantCtx, id);
    if (row) {
      this.logger.log(
        `Catégorie désactivée ` +
          `(id=${row.id}, code=${row.code}, org=${row.organizationId})`,
      );
      return toResponse(row);
    }

    // Distinction 404 vs 409 : fetch pour vérifier l'existence.
    const existing = await this.repo.findById(tenantCtx, id);
    if (!existing) throw notFoundCategory(id);

    // Row existe mais softDisable n'a rien fait → déjà is_active=false.
    throw new ConflictException({
      type: 'https://guc.cm/errors/conflict',
      title: 'Catégorie déjà désactivée',
      status: 409,
      detail:
        `La catégorie "${existing.name}" est déjà désactivée. ` +
        `Utilisez PATCH isActive=true pour réactiver.`,
      code: 'categories.already_disabled',
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ARBRE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Charge l'arbre complet des catégories (racines + descendants
   * récursifs jusqu'à `maxDepth`).
   *
   * ⚠️ **Construction de l'arbre en 2 passes** — le repo retourne
   *    une liste **plate** (`CategoryNodeRow[]`), triée par
   *    `(depth ASC, sort_order ASC, name ASC, id ASC)`. Cette
   *    propriété garantit que les parents apparaissent **avant**
   *    leurs enfants.
   *
   *    Algorithme :
   *      1. **Pass 1** — créer chaque nœud (`toNodeResponse`) et
   *         l'enregistrer dans un `Map<id, CategoryNode>`. Chaque
   *         nœud a `children: []`.
   *      2. **Pass 2** — parcourir la liste plate une seconde fois.
   *         Si `parentId === null` → push dans `roots`. Sinon →
   *         `nodesById.get(parentId).children.push(node)`.
   *
   *    **Défense en profondeur** — si un `parentId` pointe vers un
   *    nœud absent du Map (ne devrait jamais arriver car le repo
   *    garantit l'inclusion des parents), le nœud est traité comme
   *    racine (`roots.push`) plutôt que silencieusement perdu.
   *
   * ⚠️ **Pas de pagination** — l'arbre est borné par `maxDepth`. Le
   *    client pagine naturellement en explorant les branches.
   *
   * ⚠️ **`depth` retiré du DTO** — le champ `depth` (calculé par le
   *    repo) sert uniquement au tri. Le `CategoryNode` retourné
   *    n'a que `children`, pas `depth`.
   *
   * @param ctx   Contexte requête
   * @param query `{ includeInactive, maxDepth }` (validé par
   *              `GetCategoryTreeQuerySchema`)
   * @returns Arbre complet (racines + enfants récursifs)
   */
  async findTree(
    ctx: RequestContext,
    query: GetCategoryTreeQuery,
  ): Promise<CategoryTreeResponseDto> {
    const flat = await this.repo.findTreeFlat(toTenantCtx(ctx), query);
    return { items: buildTree(flat) };
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES (fonctions pures, testables indépendamment)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Convertit un `RequestContext` (HTTP) en `TenantContext` (repo).
 *
 * ⚠️ **`organizationId` retiré** — le repo utilise `organizationIds`
 *    (pluriel) pour la RLS. Le `organizationId` singulier est passé
 *    séparément à `create`.
 */
function toTenantCtx(ctx: RequestContext): TenantContext {
  return {
    userId: ctx.userId,
    organizationIds: ctx.organizationIds,
  };
}

/**
 * Garantit que `ctx.organizationId` est non-null.
 *
 * ⚠️ **Appelé UNIQUEMENT par `create`** — les autres méthodes reposent
 *    sur la RLS (voir JSDoc en tête de fichier).
 *
 * @throws InternalServerErrorException (500) si absent (bug câblage)
 */
function requireOrgId(ctx: RequestContext): string {
  if (!ctx.organizationId) {
    throw new InternalServerErrorException(
      'CategoriesService : organizationId manquant. ' +
        'Le contrôleur doit être protégé par @UseGuards(OrganizationGuard).',
    );
  }
  return ctx.organizationId;
}

/** `NotFoundException` uniforme pour les catégories introuvables. */
function notFoundCategory(id: string): NotFoundException {
  return new NotFoundException({
    type: 'https://guc.cm/errors/not-found',
    title: 'Catégorie introuvable',
    status: 404,
    detail: `Aucune catégorie avec l'identifiant ${id}.`,
    code: 'categories.not_found',
  });
}

/**
 * Mapper `CategoryRow → CategoryResponse` (plate).
 *
 * ⚠️ **12 champs mappés** — correspondance exacte avec le DTO
 *    `CategoryResponse`. Dates converties en ISO strings
 *    (`toISOString()`). Le driver `pg` retourne des `Date` JS pour
 *    `timestamptz`.
 */
function toResponse(row: CategoryRow): CategoryResponse {
  return {
    id: row.id,
    organizationId: row.organizationId,
    parentId: row.parentId,
    code: row.code,
    name: row.name,
    description: row.description,
    imageUrl: row.imageUrl,
    iconName: row.iconName,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Mapper `CategoryNodeRow → CategoryNode` (nœud d'arbre).
 *
 * ⚠️ **Identique à `toResponse`** sauf que `children: []` est
 *    initialisé (vide) et le champ `depth` (calculé par le repo) est
 *    **retiré** (pas dans le DTO `CategoryNode`).
 *
 * ⚠️ **`children` peuplé par `buildTree`** — ce mapper crée un nœud
 *    "feuille" qui sera rattaché à son parent lors de la 2ᵉ passe.
 */
function toNodeResponse(row: CategoryNodeRow): CategoryNode {
  return {
    id: row.id,
    organizationId: row.organizationId,
    parentId: row.parentId,
    code: row.code,
    name: row.name,
    description: row.description,
    imageUrl: row.imageUrl,
    iconName: row.iconName,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    children: [],
  };
}

/**
 * Construit l'arbre depuis la liste plate retournée par
 * `findTreeFlat`. **2 passes linéaires**.
 *
 * ⚠️ **Pré-condition** — la liste plate est triée par
 *    `(depth, sort_order, name, id)`, ce qui garantit que chaque
 *    parent apparaît avant ses enfants. Le tri final des `children`
 *    respecte donc `(sort_order, name, id)` par construction.
 *
 * ⚠️ **Défense en profondeur** — si `parentId` pointe vers un nœud
 *    absent du Map (ne devrait jamais arriver), le nœud est traité
 *    comme racine plutôt que perdu.
 *
 * ⚠️ **Complexité** — O(n) temps, O(n) mémoire. Pour ~500 catégories
 *    (borne supérieure réaliste), < 1 ms.
 */
function buildTree(flat: CategoryNodeRow[]): CategoryNode[] {
  const nodesById = new Map<string, CategoryNode>();
  const roots: CategoryNode[] = [];

  // Pass 1 : créer tous les nœuds (feuilles, children: [])
  for (const row of flat) {
    nodesById.set(row.id, toNodeResponse(row));
  }

  // Pass 2 : attacher chaque nœud à son parent (ou racine)
  for (const row of flat) {
    const node = nodesById.get(row.id)!;
    if (row.parentId === null) {
      roots.push(node);
    } else {
      const parent = nodesById.get(row.parentId);
      if (parent) {
        parent.children.push(node);
      } else {
        // Défense en profondeur — ne devrait jamais arriver (le repo
        // garantit l'inclusion des parents via la récursion).
        roots.push(node);
      }
    }
  }

  return roots;
}
