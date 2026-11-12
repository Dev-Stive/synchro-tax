/**
 * Rôle : Dépôt SQL de la table `documents` (feature documents). Seul point d'accès à la table depuis l'API. Toutes les requêtes passent par TenantContextRunner pour que la RLS isole les données entre organisations.
 *
 * Dépend de :
 *   - apps/api/src/database/sql-repository.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * Ressources DB touchées : documents
 *
 * À respecter :
 *   - SELECT/INSERT/UPDATE/DELETE toujours paramétrés ($1, $2) — jamais d'interpolation.
 *   - RLS appliquée par la base — set_config('app.organization_ids') fait par TenantContextRunner.
 *   - Exclure les documents supprimés logiquement des lectures ordinaires.
 *   - Mappe les codes SQLSTATE via pgErrorToHttp() — jamais de message PG brut remonté.
 *
 * Migrations d'origine : 0004_accounting
 */
import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';

/** Row typé de la table documents. */
export interface DocumentsRow {
  id: string;
  organization_id: string;
  uploaded_by: string;
  kind: string;
  original_filename: string;
  mime_type: string;
  size_bytes: string;
  sha256: string;
  storage_key: string;
  scan_status: 'pending' | 'clean' | 'infected' | 'failed';
  scanned_at: string | null;
  created_at: string;
  deleted_at: string | null;
  deleted_by: string | null;
}

/** Métadonnées de base nécessaires à l'insertion d'un fichier. */
export interface CreateUploadedDocument {
  id: string;
  organizationId: string;
  uploadedBy: string;
  kind: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  storageKey: string;
}

/**
 * Dépôt SQL de la table `documents`.
 * Les requêtes utilisent les helpers de SqlRepository et son runner RLS.
 */
@Injectable()
export class DocumentsRepository extends SqlRepository {
  /**
   * Injecte le runner transactionnel partagé par le module base de données.
   *
   * @param runner Exécuteur utilisant le pool PostgreSQL Nest partagé
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Cherche une ligne par identifiant.
   *
   * @param ctx Contexte tenant (RLS)
   * @param id UUID de la ligne
   * @returns La ligne trouvée, ou null
   */
  async findById(ctx: TenantContext, id: string): Promise<DocumentsRow | null> {
    return this.queryOne<DocumentsRow>(
      ctx,
      'SELECT * FROM documents WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
  }

  /**
   * Liste les documents actifs, du plus récent au plus ancien.
   *
   * @param ctx Contexte tenant
   * @param limit Nombre max (défaut 50, max 200)
   */
  async list(ctx: TenantContext, limit = 50): Promise<DocumentsRow[]> {
    return this.query<DocumentsRow>(
      ctx,
      `SELECT id, organization_id, uploaded_by, kind, original_filename,
              mime_type, size_bytes, sha256, storage_key, scan_status,
              scanned_at, created_at, deleted_at, deleted_by
         FROM documents
        WHERE deleted_at IS NULL
        ORDER BY created_at DESC, id DESC
        LIMIT $1`,
      [Math.min(Math.max(limit, 1), 200)],
    );
  }

  /**
   * Enregistre en base les métadonnées d'un fichier déjà stocké.
   *
   * @param ctx Contexte RLS de l'organisation.
   * @param input Métadonnées normalisées et clé opaque du bucket.
   * @returns La ligne créée, sans jamais exposer le contenu du fichier.
   */
  async createUploaded(
    ctx: TenantContext,
    input: CreateUploadedDocument,
  ): Promise<DocumentsRow> {
    const row = await this.queryOne<DocumentsRow>(
      ctx,
      `INSERT INTO documents (
         id, organization_id, uploaded_by, kind, original_filename,
         mime_type, size_bytes, sha256, storage_key
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, organization_id, uploaded_by, kind, original_filename,
         mime_type, size_bytes, sha256, storage_key, scan_status, scanned_at,
         created_at, deleted_at, deleted_by`,
      [
        input.id,
        input.organizationId,
        input.uploadedBy,
        input.kind,
        input.originalFilename,
        input.mimeType,
        input.sizeBytes,
        input.sha256,
        input.storageKey,
      ],
    );
    if (!row) {
      throw new Error('Insertion de document sans ligne retournée.');
    }
    return row;
  }
}
