/**
 * Rôle : accès SQL en lecture seule au référentiel global
 * `integration_capability_types`.
 *
 * La table n'a ni portée organisationnelle, ni UUID, ni horodatage. Sa clé
 * primaire `code` sert au détail et à une pagination keyset ascendante. Les
 * écritures sont volontairement absentes : la migration de durcissement
 * retire INSERT, UPDATE et DELETE au rôle applicatif afin que les changements
 * de catalogue passent par des migrations et des seeds relus.
 *
 * Toutes les requêtes utilisent `SqlRepository` et un contexte authentifié;
 * aucun filtre tenant ne s'applique à ce référentiel global.
 *
 * Dépend de `SqlRepository`, `TenantContextRunner` et des contrats de
 * `capability-types.dto.ts`.
 * Ressources DB touchées : `integration_capability_types`.
 * Migrations d'origine : `0015_integration_routing`,
 * `0021_rls_supabase_hardening`.
 */
import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type { ListCapabilityTypesQuery } from './capability-types.dto';

/** Projection camelCase exacte des colonnes exposées par le référentiel. */
export interface CapabilityTypeRow {
  /** Code stable et clé primaire, par exemple `payment.collect`. */
  code: string;
  /** Domaine fonctionnel, par exemple `payment` ou `messaging`. */
  category: string;
  /** Texte descriptif stocké dans le catalogue. */
  description: string;
}

/** Liste blanche des colonnes, commune au détail et à la liste. */
const SELECT_COLUMNS = `
  code,
  category,
  description
`;

/** Dépôt SQL du catalogue de types de capacité, strictement en lecture seule. */
@Injectable()
export class CapabilityTypesRepository extends SqlRepository {
  /**
   * @param runner Runner partagé de la base applicative.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Recherche un type de capacité par sa clé primaire textuelle.
   *
   * @param ctx Contexte de session transmis au runner SQL.
   * @param code Code validé du type de capacité.
   * @returns La projection trouvée ou `null` si le code n'existe pas.
   */
  async findByCode(
    ctx: TenantContext,
    code: string,
  ): Promise<CapabilityTypeRow | null> {
    return this.queryOne<CapabilityTypeRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM integration_capability_types
        WHERE code = $1`,
      [code],
    );
  }

  /**
   * Recherche le catalogue par catégorie et/ou texte, avec pagination
   * keyset stable sur `code ASC`.
   *
   * Les caractères `%`, `_` et `\\` de la recherche sont échappés afin que
   * `q` reste une recherche littérale et ne devienne pas un motif ILIKE fourni
   * par le client. Tous les filtres et curseurs sont des paramètres SQL.
   *
   * @param ctx Contexte de session transmis au runner SQL.
   * @param query Filtres et taille de page validés par Zod.
   * @returns Les lignes de la page et le code de continuation éventuel.
   */
  async list(
    ctx: TenantContext,
    query: ListCapabilityTypesQuery,
  ): Promise<{ rows: CapabilityTypeRow[]; nextCursor: string | null }> {
    const where: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.category) {
      where.push(`category = ${addParam(query.category)}`);
    }

    if (query.q) {
      const escaped = query.q.replace(
        /[\\%_]/g,
        (character) => `\\${character}`,
      );
      const pattern = addParam(`%${escaped}%`);
      where.push(
        `(code ILIKE ${pattern} ESCAPE '\\' OR ` +
          `category ILIKE ${pattern} ESCAPE '\\' OR ` +
          `description ILIKE ${pattern} ESCAPE '\\')`,
      );
    }

    if (query.cursor) {
      where.push(`code > ${addParam(query.cursor)}`);
    }

    const limitParam = addParam(query.limit + 1);
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await this.query<CapabilityTypeRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM integration_capability_types
         ${whereSql}
        ORDER BY code ASC
        LIMIT ${limitParam}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows.at(-1);

    return {
      rows: pageRows,
      nextCursor: hasMore && last ? last.code : null,
    };
  }
}
