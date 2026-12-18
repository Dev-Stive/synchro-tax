/**
 * Adaptateur SQL de `integration_connections`.
 *
 * Toutes les instructions passent par `SqlRepository` et le runner tenant
 * standard, même si les lignes sont de portée plateforme. Les projections
 * sont explicites; la référence Vault n'est sélectionnée que pour le service
 * métier, jamais pour une réponse HTTP. Les requêtes d'écriture traduisent
 * les contraintes attendues sans exposer de diagnostics SQL.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';

import {
  buildCursorClause,
  encodeCursor,
} from '../../../common/pagination/cursor';
import { isPgError } from '../../../database/pg-errors';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ConnectionEnvironment,
  ConnectionKind,
  CreateConnectionDto,
  ListConnectionsQuery,
  UpdateConnectionDto,
} from './connections.dto';

/** Champs de création explicitement exclus du credential en clair. */
export type ConnectionCreateFields = Omit<CreateConnectionDto, 'secret'>;

/** Champs persistables d'un patch, sans credential en clair. */
export type ConnectionUpdateFields = Omit<UpdateConnectionDto, 'secret'>;

/**
 * Ligne interne de connexion.
 *
 * `secretReference` ne doit jamais être sérialisé ni retourné par un
 * contrôleur; le service l'utilise exclusivement pour les opérations Vault.
 */
export interface ConnectionRecord {
  /** UUID primaire de la connexion. */
  id: string;
  /** Fournisseur parent, absent lorsque la ligne est globale. */
  providerId: string | null;
  /** Code stable unique utilisé par les adaptateurs. */
  code: string;
  /** Domaine d'intégration conservé dans l'enum PostgreSQL. */
  kind: ConnectionKind;
  /** Environnement cible des requêtes d'intégration. */
  environment: ConnectionEnvironment;
  /** Nom lisible de la configuration. */
  label: string;
  /** Indique si le moteur peut sélectionner la connexion. */
  isEnabled: boolean;
  /** Indique si cette connexion est prioritaire pour son fournisseur. */
  isPrimary: boolean;
  /** URL HTTPS de base, ou null. */
  baseUrl: string | null;
  /** Référence opaque Vault strictement réservée au service. */
  secretReference: string | null;
  /** Confirmation humaine de l'accès fournisseur. */
  accessConfirmed: boolean;
  /** Référence documentaire non secrète, ou null. */
  evidenceReference: string | null;
  /** Pays associé à la connexion, ou null. */
  countryCode: string | null;
  /** Dernière rotation de credential, ou null. */
  secretRotatedAt: string | null;
  /** Échéance facultative du secret, ou null. */
  secretExpiresAt: string | null;
  /** Priorité d'affichage dans les écrans d'administration. */
  sortOrder: number;
  /** Horodatage UTC de création. */
  createdAt: string;
  /** Horodatage UTC de dernière modification. */
  updatedAt: string;
}

/** Page interne retournée par la requête keyset du dépôt. */
export interface ConnectionPage {
  /** Lignes de la page, triées par date puis par UUID décroissants. */
  rows: ConnectionRecord[];
  /** Curseur de continuation ou null en fin de résultat. */
  nextCursor: string | null;
}

/** Valeurs Vault à persister lors d'une création ou rotation de secret. */
export interface ConnectionSecretUpdate {
  /** Référence Vault opaque, jamais une valeur secrète en clair. */
  reference: string | null;
  /** Horodatage ISO de la rotation, ou null si le secret est absent. */
  rotatedAt: string | null;
}

/** Projection explicite des colonnes persistées et des noms JSON publics. */
const CONNECTION_COLUMNS = `
  id,
  provider_id AS "providerId",
  code,
  kind::text AS kind,
  environment::text AS environment,
  label,
  is_enabled AS "isEnabled",
  is_primary AS "isPrimary",
  base_url AS "baseUrl",
  secret_reference AS "secretReference",
  access_confirmed AS "accessConfirmed",
  evidence_reference AS "evidenceReference",
  country_code AS "countryCode",
  to_char(
    secret_rotated_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
  ) AS "secretRotatedAt",
  to_char(
    secret_expires_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
  ) AS "secretExpiresAt",
  sort_order AS "sortOrder",
  to_char(
    created_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
  ) AS "createdAt",
  to_char(
    updated_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
  ) AS "updatedAt"
`;

/** Correspondance fixe des champs patchables vers les colonnes SQL. */
type PersistedUpdateField = keyof ConnectionUpdateFields;

const UPDATE_COLUMNS: Record<PersistedUpdateField, string> = {
  code: 'code',
  kind: 'kind',
  environment: 'environment',
  label: 'label',
  isEnabled: 'is_enabled',
  isPrimary: 'is_primary',
  baseUrl: 'base_url',
  accessConfirmed: 'access_confirmed',
  evidenceReference: 'evidence_reference',
  countryCode: 'country_code',
  secretExpiresAt: 'secret_expires_at',
  sortOrder: 'sort_order',
};

/** Casts explicites nécessaires aux enums et aux colonnes PostgreSQL spécialisées. */
const UPDATE_CASTS: Partial<Record<PersistedUpdateField, string>> = {
  kind: '::integration_kind',
  environment: '::integration_environment',
  countryCode: '::char(2)',
  secretExpiresAt: '::timestamptz',
};

/**
 * Dépôt SQL de la ressource plateforme des connexions.
 *
 * Le rôle applicatif reçoit son contexte authentifié pour chaque opération;
 * l'isolation d'accès reste celle des policies RLS et du runner commun.
 */
@Injectable()
export class ConnectionsRepository extends SqlRepository {
  /**
   * Injecte le runner PostgreSQL transactionnel partagé par l'API.
   *
   * @param runner Runner RLS fourni par `DatabaseModule`.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Vérifie si le fournisseur parent existe sans sélectionner ses colonnes.
   *
   * @param ctx Contexte authentifié utilisé par la transaction RLS.
   * @param providerId UUID du fournisseur parent.
   * @returns true lorsque la clé fournisseur existe.
   */
  async providerExists(
    ctx: TenantContext,
    providerId: string,
  ): Promise<boolean> {
    const result = await this.queryOne<{ providerExists: boolean }>(
      ctx,
      'SELECT EXISTS (SELECT 1 FROM integration_providers WHERE id = $1) AS "providerExists"',
      [providerId],
    );
    return result?.providerExists === true;
  }

  /**
   * Recherche une connexion par UUID, avec contrôle parent facultatif.
   *
   * Le filtre `providerId` garantit qu'un détail imbriqué ne traverse pas
   * la relation parent-enfant; un enfant d'un autre fournisseur paraît absent.
   *
   * @param ctx Contexte authentifié utilisé par la transaction RLS.
   * @param id UUID de la connexion.
   * @param providerId UUID parent facultatif pour les routes imbriquées.
   * @returns Enregistrement interne, ou null si l'identifiant ne correspond pas.
   */
  async findById(
    ctx: TenantContext,
    id: string,
    providerId?: string,
  ): Promise<ConnectionRecord | null> {
    const params: unknown[] = [id];
    const parentFilter = providerId
      ? `AND provider_id = $${params.push(providerId)}`
      : '';
    return this.queryOne<ConnectionRecord>(
      ctx,
      `SELECT ${CONNECTION_COLUMNS}
         FROM integration_connections
        WHERE id = $1 ${parentFilter}`,
      params,
    );
  }

  /**
   * Recherche une page keyset avec les filtres demandés par l'administration.
   *
   * Les termes de recherche sont échappés pour conserver leur sens littéral;
   * les valeurs restent toujours des paramètres SQL. La lecture d'une ligne
   * supplémentaire détermine si une page suivante existe.
   *
   * @param ctx Contexte authentifié utilisé par la transaction RLS.
   * @param query Filtres validés par `ListConnectionsQuerySchema`.
   * @returns Page de connexions et curseur de continuation éventuel.
   */
  async list(
    ctx: TenantContext,
    query: ListConnectionsQuery,
  ): Promise<ConnectionPage> {
    const filters: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.providerId) {
      filters.push(`provider_id = ${addParam(query.providerId)}`);
    }
    if (query.kind) {
      filters.push(`kind = ${addParam(query.kind)}::integration_kind`);
    }
    if (query.environment) {
      filters.push(
        `environment = ${addParam(query.environment)}::integration_environment`,
      );
    }
    if (query.isEnabled !== undefined) {
      filters.push(`is_enabled = ${addParam(query.isEnabled === 'true')}`);
    }
    if (query.countryCode) {
      filters.push(`country_code = ${addParam(query.countryCode)}::char(2)`);
    }
    if (query.q) {
      const escaped = query.q.replace(/[\\%_]/g, '\\$&');
      const pattern = addParam(`%${escaped}%`);
      filters.push(
        `(code ILIKE ${pattern} ESCAPE '\\' OR label ILIKE ${pattern} ESCAPE '\\')`,
      );
    }

    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      filters.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    const whereSql = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    params.push(query.limit + 1);
    const rows = await this.query<ConnectionRecord>(
      ctx,
      `SELECT ${CONNECTION_COLUMNS}
         FROM integration_connections
         ${whereSql}
        ORDER BY created_at DESC, id DESC
        LIMIT $${params.length}`,
      params,
    );
    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows.at(-1);
    return {
      rows: pageRows,
      nextCursor:
        hasMore && last
          ? encodeCursor({ createdAt: last.createdAt, id: last.id })
          : null,
    };
  }

  /**
   * Crée une connexion et retourne sa projection interne contrôlée.
   *
   * Le secret en clair ne transite pas par cette méthode; seul son identifiant
   * Vault opaque est persisté dans `secret_reference`.
   *
   * @param ctx Contexte authentifié utilisé par la transaction RLS.
   * @param providerId UUID du fournisseur auquel la connexion est rattachée.
   * @param dto Champs de connexion déjà validés par Zod.
   * @param secret Valeurs de référence Vault à persister, si un secret existe.
   * @returns Enregistrement créé avec sa projection explicite.
   */
  async create(
    ctx: TenantContext,
    providerId: string,
    dto: ConnectionCreateFields,
    secret: ConnectionSecretUpdate,
  ): Promise<ConnectionRecord> {
    try {
      const row = await this.queryOne<ConnectionRecord>(
        ctx,
        `INSERT INTO integration_connections (
           provider_id, code, kind, environment, label, is_enabled,
           base_url, secret_reference, access_confirmed, evidence_reference,
           country_code, secret_rotated_at, secret_expires_at, is_primary,
           sort_order
         ) VALUES (
           $1, $2, $3::integration_kind, $4::integration_environment, $5,
           $6, $7, $8, $9, $10, $11::char(2), $12::timestamptz,
           $13::timestamptz, $14, $15
         )
         RETURNING ${CONNECTION_COLUMNS}`,
        [
          providerId,
          dto.code,
          dto.kind,
          dto.environment,
          dto.label,
          dto.isEnabled,
          dto.baseUrl ?? null,
          secret.reference,
          dto.accessConfirmed,
          dto.evidenceReference ?? null,
          dto.countryCode ?? null,
          secret.rotatedAt,
          dto.secretExpiresAt ?? null,
          dto.isPrimary,
          dto.sortOrder,
        ],
      );
      if (!row) throw new Error('Connection insert did not return a row');
      return row;
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  /**
   * Applique un patch sans incorporer de noms de colonnes fournis par le client.
   *
   * Les propriétés non secrètes passent par `UPDATE_COLUMNS`; le changement
   * Vault est transmis séparément, ce qui empêche le plaintext d'atteindre SQL.
   *
   * @param ctx Contexte authentifié utilisé par la transaction RLS.
   * @param providerId UUID parent attendu.
   * @param id UUID de la connexion à modifier.
   * @param dto Patch validé; le secret est ignoré par le générateur SQL.
   * @param secret Nouveau pointeur Vault si une rotation a été demandée.
   * @returns Enregistrement mis à jour ou null si la relation n'existe plus.
   */
  async update(
    ctx: TenantContext,
    providerId: string,
    id: string,
    dto: ConnectionUpdateFields,
    secret?: ConnectionSecretUpdate,
  ): Promise<ConnectionRecord | null> {
    const assignments: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'secret' || value === undefined || !isUpdateField(key)) {
        continue;
      }
      values.push(value);
      assignments.push(
        `${UPDATE_COLUMNS[key]} = $${values.length}${UPDATE_CASTS[key] ?? ''}`,
      );
    }

    if (secret) {
      values.push(secret.reference);
      assignments.push(`secret_reference = $${values.length}`);
      values.push(secret.rotatedAt);
      assignments.push(`secret_rotated_at = $${values.length}::timestamptz`);
    }
    if (assignments.length === 0) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/empty-connection-update',
        title: 'Modification vide',
        status: 400,
        detail: 'Au moins un champ de connexion doit être fourni.',
        code: 'integrations.connection_update_empty',
      });
    }

    values.push(id, providerId);
    try {
      return await this.queryOne<ConnectionRecord>(
        ctx,
        `UPDATE integration_connections
            SET ${assignments.join(', ')}
          WHERE id = $${values.length - 1}
            AND provider_id = $${values.length}
          RETURNING ${CONNECTION_COLUMNS}`,
        values,
      );
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  /**
   * Retire la référence Vault uniquement si elle n'a pas changé entre lecture et écriture.
   *
   * Cette opération est réservée à une connexion désactivée; le service
   * supprime auparavant le secret du coffre et compense si cette écriture
   * échoue. La clause de comparaison évite d'effacer une rotation concurrente.
   *
   * @param ctx Contexte authentifié utilisé par la transaction RLS.
   * @param providerId UUID du fournisseur parent attendu.
   * @param id UUID de la connexion.
   * @param expectedReference Référence Vault observée avant la suppression.
   * @returns Enregistrement mis à jour, ou null si l'état a changé.
   */
  async clearSecret(
    ctx: TenantContext,
    providerId: string,
    id: string,
    expectedReference: string,
  ): Promise<ConnectionRecord | null> {
    return this.queryOne<ConnectionRecord>(
      ctx,
      `UPDATE integration_connections
          SET secret_reference = NULL, secret_rotated_at = NULL
        WHERE id = $1
          AND provider_id = $2
          AND is_enabled = false
          AND secret_reference = $3
        RETURNING ${CONNECTION_COLUMNS}`,
      [id, providerId, expectedReference],
    );
  }

  /**
   * Restaure un secret réécrit dans Vault après échec de la suppression DB.
   *
   * Le compare-and-set évite d'écraser une rotation concurrente. Le nouveau
   * secret reste désactivé du point de vue du routage tant que la connexion
   * est désactivée.
   *
   * @param ctx Contexte authentifié utilisé par la transaction RLS.
   * @param providerId UUID du fournisseur parent attendu.
   * @param id UUID de la connexion.
   * @param expectedReference Ancienne référence toujours associée à la ligne.
   * @param replacementReference Nouvelle référence restaurée dans Vault.
   * @param rotatedAt Horodatage de la restauration.
   * @returns true si la référence a été remplacée.
   */
  async restoreSecret(
    ctx: TenantContext,
    providerId: string,
    id: string,
    expectedReference: string,
    replacementReference: string,
    rotatedAt: string,
  ): Promise<boolean> {
    const row = await this.queryOne<{ id: string }>(
      ctx,
      `UPDATE integration_connections
          SET secret_reference = $4, secret_rotated_at = $5::timestamptz
        WHERE id = $1
          AND provider_id = $2
          AND secret_reference = $3
        RETURNING id`,
      [id, providerId, expectedReference, replacementReference, rotatedAt],
    );
    return row !== null;
  }

  /**
   * Supprime une connexion seulement si elle est désactivée et sans secret.
   *
   * Les relations enfants restent protégées par les clés étrangères; aucune
   * suppression en cascade n'est demandée par cette ressource.
   *
   * @param ctx Contexte authentifié utilisé par la transaction RLS.
   * @param providerId UUID du fournisseur parent attendu.
   * @param id UUID de la connexion à supprimer.
   * @returns true si une ligne a été supprimée.
   * @throws ConflictException si une capacité, une route ou un prestataire
   *         de paiement référence encore la connexion.
   */
  async delete(
    ctx: TenantContext,
    providerId: string,
    id: string,
  ): Promise<boolean> {
    try {
      return (
        (await this.execute(
          ctx,
          `DELETE FROM integration_connections
            WHERE id = $1
              AND provider_id = $2
              AND is_enabled = false
              AND secret_reference IS NULL`,
          [id, providerId],
        )) > 0
      );
    } catch (error) {
      if (isPgError(error) && error.code === '23503') {
        throw new ConflictException({
          type: 'https://guc.cm/errors/integration-connection-in-use',
          title: 'Connexion encore utilisée',
          status: 409,
          detail:
            'Cette connexion ne peut pas être supprimée tant que des ressources en dépendent.',
          code: 'integrations.connection_in_use',
        });
      }
      throw error;
    }
  }

  /**
   * Convertit les contraintes SQL attendues en erreurs métier sûres.
   *
   * Les messages, valeurs et noms de contraintes PostgreSQL ne sont jamais
   * recopiés dans la réponse HTTP.
   *
   * @param error Erreur PostgreSQL provenant d'une écriture.
   * @throws ConflictException pour une clé unique déjà utilisée.
   * @throws BadRequestException pour une relation ou une règle de données invalide.
   */
  private translateWriteError(error: unknown): never {
    if (isPgError(error) && error.code === '23505') {
      throw new ConflictException({
        type: 'https://guc.cm/errors/integration-connection-conflict',
        title: 'Connexion en conflit',
        status: 409,
        detail:
          'Le code est déjà utilisé ou une autre connexion principale existe pour cet environnement.',
        code: 'integrations.connection_conflict',
      });
    }
    if (isPgError(error) && error.code === '23503') {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/integration-connection-reference-invalid',
        title: 'Référence de connexion invalide',
        status: 400,
        detail:
          'Le fournisseur ou le pays indiqué ne correspond pas à une référence existante.',
        code: 'integrations.connection_reference_invalid',
      });
    }
    if (isPgError(error) && error.code === '23514') {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/integration-connection-proof-required',
        title: 'Preuve de connexion requise',
        status: 400,
        detail:
          'Une connexion de production activée exige un accès confirmé et une référence de preuve.',
        code: 'integrations.connection_proof_required',
      });
    }
    throw error;
  }
}

/**
 * Vérifie qu'une propriété de patch est liée à une colonne déclarée.
 *
 * Cette garde protège également les appels directs au dépôt qui ne passent
 * pas par le contrôleur Zod.
 *
 * @param key Nom de propriété obtenu lors de l'énumération du patch.
 * @returns true si le dépôt possède une correspondance SQL sûre pour ce champ.
 */
function isUpdateField(key: string): key is PersistedUpdateField {
  return Object.hasOwn(UPDATE_COLUMNS, key);
}
