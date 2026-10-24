/**
 * Rôle : Encode/décode le curseur de pagination (base64url de {createdAt,
 * id}). Construit la clause SQL WHERE (created_at, id) < ($n, $n+1).
 * Borne la limite à [1, MAX_LIMIT]. Source UNIQUE de vérité pour toute
 * pagination keyset dans le projet.
 *
 * Dépend de :
 *   - @nestjs/common (BadRequestException uniquement)
 *   - node:buffer (encodage base64url)
 *
 * À respecter :
 *   - Curseur stable : (created_at DESC, id DESC) — jamais OFFSET.
 *   - Borne limit [1, 200]. Défaut 50.
 *   - Curseur invalide → BadRequestException (400), quel que soit l'appelant.
 *   - Aucune dépendance à `pg`, `TenantContextRunner` ou à un dépôt :
 *     ce module est purement fonctionnel et testable en isolation.
 *
 * Utilisé par :
 *   - `SqlRepository` (délégation des méthodes protected)
 *   - Les use-cases qui construisent leurs propres requêtes paginées
 *   - Les workers qui lisent de grands volumes
 */

import { BadRequestException } from '@nestjs/common';
import { Buffer } from 'node:buffer';

/**
 * Limite maximale autorisée pour une page. Toute valeur supérieure est
 * ramenée à ce plafond (protection contre les requêtes abusives qui
 * chargeraient toute la table en mémoire).
 *
 * Doit rester alignée avec la contrainte `?limit ≤ 200` documentée dans
 * l'OpenAPI et les DTO Zod (`ListQuerySchema`).
 */
export const MAX_LIMIT = 200 as const;

/**
 * Limite par défaut si l'appelant ne fournit aucune valeur.
 * 50 = compromis taille de payload / nombre de round-trips.
 */
export const DEFAULT_LIMIT = 50 as const;

/**
 * Payload encodé dans le curseur.
 *
 * Le curseur transporte uniquement la clé composite `(created_at, id)` de
 * la dernière ligne retournée. Aucune donnée métier, aucun identifiant
 * d'organisation, aucun filtre : le serveur ne fait pas confiance au
 * contenu, il l'utilise seulement pour construire la clause `WHERE`.
 */
export interface CursorPayload {
  /**
   * Date ISO 8601 de `created_at` de la dernière ligne retournée.
   * Exemple : `"2026-10-23T08:15:32.123Z"`.
   */
  createdAt: string;

  /**
   * Identifiant uuid v7 de la dernière ligne retournée.
   * Sert de clé de départage quand plusieurs lignes ont le même
   * `created_at` (granularité microseconde PostgreSQL).
   */
  id: string;
}

/**
 * Fragment SQL de pagination retourné par `buildCursorClause`.
 *
 * Ne contient PAS le mot-clé `WHERE` : l'appelant compose lui-même ses
 * filtres métier (ex. `WHERE deleted_at IS NULL AND ${clause.where}`).
 */
export interface CursorClause {
  /**
   * Fragment SQL à insérer après `WHERE` ou après `AND`.
   * Exemple : `"(created_at, id) < ($1, $2)"`.
   */
  where: string;

  /**
   * Paramètres à concaténer avec ceux déjà fournis par l'appelant.
   * L'ordre correspond aux `$n` utilisés dans `where`.
   */
  params: unknown[];
}

/**
 * Normalise une limite demandée par le client.
 *
 * - `undefined` → `DEFAULT_LIMIT` (50)
 * - `NaN`, `Infinity`, ≤ 0 → `DEFAULT_LIMIT`
 * - `> MAX_LIMIT` → `MAX_LIMIT` (200)
 * - Valeur fractionnaire → arrondie à l'entier inférieur
 *
 * @param limit Limite brute (query string, DTO non validé, etc.)
 * @returns Limite effective garantie dans `[1, MAX_LIMIT]`
 *
 * @example
 * ```ts
 * normalizeLimit(undefined); // 50
 * normalizeLimit(0);         // 50
 * normalizeLimit(1000);      // 200
 * normalizeLimit(42.7);      // 42
 * ```
 */
export function normalizeLimit(limit: number | undefined | null): number {
  if (limit === undefined || limit === null || Number.isNaN(limit)) {
    return DEFAULT_LIMIT;
  }
  const floored = Math.floor(limit);
  if (!Number.isFinite(floored) || floored < 1) {
    return DEFAULT_LIMIT;
  }
  return Math.min(floored, MAX_LIMIT);
}

/**
 * Encode un payload `{ createdAt, id }` en curseur base64url opaque.
 *
 * Le base64url (RFC 4648 §5) est utilisé plutôt que le base64 standard
 * pour que le curseur soit directement utilisable dans une URL de query
 * string sans ré-encodage supplémentaire.
 *
 * ⚠️ Le curseur n'est **pas signé** : il ne contient aucune donnée
 * sensible, et un client qui le modifie ne peut que choisir un point de
 * départ différent dans son propre jeu de données. La RLS empêche toute
 * fuite inter-organisation.
 *
 * @param row Objet contenant `createdAt` (Date ou ISO 8601) et `id`
 * @returns Curseur opaque compatible URL
 *
 * @example
 * ```ts
 * encodeCursor({ createdAt: '2026-10-23T08:15:32.123Z', id: 'a3f1…' });
 * // => "eyJjcmVhdGVkQXQiOiIyMDI2LTEwLTIzVDA4OjE1OjMyLjEyM1oiLCJpZCI6..."
 * ```
 */
export function encodeCursor(row: {
  createdAt: string | Date;
  id: string;
}): string {
  const payload: CursorPayload = {
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : row.createdAt,
    id: row.id,
  };
  return Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
}

/**
 * Décode un curseur base64url en payload `{ createdAt, id }`.
 *
 * Vérifie la **forme** du payload (deux chaînes non vides), pas la
 * validité sémantique de `createdAt` ou `id`. Le serveur utilise ensuite
 * ces valeurs comme paramètres SQL — pas de risque d'injection puisque
 * la requête est paramétrée.
 *
 * @param cursor Curseur opaque fourni par le client
 * @returns Payload décodé et validé structurellement
 * @throws BadRequestException si le curseur est vide, non base64url,
 *         non JSON, ou si les champs attendus sont absents.
 *
 * @example
 * ```ts
 * decodeCursor('eyJjcmVhdGVkQXQiOi...');
 * // => { createdAt: '2026-10-23T08:15:32.123Z', id: 'a3f1…' }
 * ```
 */
export function decodeCursor(cursor: string): CursorPayload {
  if (typeof cursor !== 'string' || cursor.length === 0) {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail: 'Le curseur est vide.',
    });
  }

  let parsed: unknown;
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf-8');
    parsed = JSON.parse(raw);
  } catch {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail: 'Le curseur est mal formé (base64url ou JSON invalide).',
    });
  }

  const obj = parsed as Partial<CursorPayload> | null;
  if (
    !obj ||
    typeof obj.createdAt !== 'string' ||
    obj.createdAt.length === 0 ||
    typeof obj.id !== 'string' ||
    obj.id.length === 0
  ) {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail: 'Le curseur ne contient pas les champs attendus (createdAt, id).',
    });
  }

  return { createdAt: obj.createdAt, id: obj.id };
}

/**
 * Construit le fragment SQL de pagination keyset.
 *
 * Retourne uniquement `(created_at, id) < ($n, $n+1)` — **sans** le mot-clé
 * `WHERE` — pour que l'appelant compose librement ses filtres métier.
 *
 * L'ordre `(created_at DESC, id DESC)` est **imposé** par convention :
 * la clause `<` correspond à un tri décroissant. Pour un tri croissant,
 * utiliser `>` et `ORDER BY … ASC` côté requête.
 *
 * @param cursor     Curseur optionnel (absent = première page, pas de clause)
 * @param startIndex Index du premier paramètre déjà utilisé par l'appelant.
 *                   Par défaut `1` : la clause utilisera `$1` et `$2`.
 *                   Si l'appelant a déjà 3 paramètres, passer `4`.
 * @returns Fragment `{ where, params }`, ou `null` si pas de curseur.
 * @throws BadRequestException si `cursor` est fourni mais invalide (via
 *         `decodeCursor`).
 *
 * @example
 * ```ts
 * // Première page
 * const clause = buildCursorClause(undefined);
 * // => null
 *
 * // Page suivante, aucun paramètre existant
 * const clause = buildCursorClause(cursor);
 * // => { where: '(created_at, id) < ($1, $2)',
 * //      params: ['2026-10-23T08:15:32.123Z', 'a3f1…'] }
 *
 * // Avec 2 paramètres métier déjà présents
 * const clause = buildCursorClause(cursor, 3);
 * // => { where: '(created_at, id) < ($3, $4)', params: [...] }
 * ```
 */
export function buildCursorClause(
  cursor: string | undefined | null,
  startIndex = 1,
): CursorClause | null {
  if (cursor === undefined || cursor === null || cursor.length === 0) {
    return null;
  }
  const { createdAt, id } = decodeCursor(cursor);
  return {
    where: `(created_at, id) < ($${startIndex}, $${startIndex + 1})`,
    params: [createdAt, id],
  };
}
