/**
 * Rôle : règles d'application de `documents` : lecture des métadonnées,
 * orchestration des uploads et téléchargement contrôlé après analyse.
 *
 * Dépend de :
 *   - apps/api/src/features/documents/documents/documents.repository.ts
 *   - apps/api/src/features/documents/documents/documents.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : documents
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Ne jamais exposer la clé de stockage dans les réponses HTTP.
 *   - Ne servir les fichiers qu'après confirmation de l'analyse antivirus.
 *
 * Migrations d'origine : 0004_accounting
 */
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DocumentsRepository, type DocumentsRow } from './documents.repository';
import type { TenantContext } from '../../../database/tenant-context';
import { StorageService } from '../../../supabase/storage.service';
import {
  UploadDocumentUseCase,
  type UploadDocumentInput,
} from '../use-cases/upload-document.use-case';

/** Métadonnées publiques, sans identifiant interne du stockage. */
export interface DocumentResponse {
  id: string;
  name: string;
  kind: string;
  mimeType: string;
  size: number;
  scanStatus: DocumentsRow['scan_status'];
  createdAt: string;
  url: string;
}

/**
 * Service métier de `documents`.
 * Ne divulgue que les métadonnées utiles aux consommateurs HTTP.
 */
@Injectable()
export class DocumentsService {
  constructor(
    private readonly repo: DocumentsRepository,
    private readonly uploadDocument: UploadDocumentUseCase,
    private readonly storage: StorageService,
  ) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<DocumentResponse> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw new NotFoundException();
    return this.toResponse(row);
  }

  /** Liste les métadonnées des documents actifs visibles par la RLS. */
  async list(ctx: TenantContext, limit?: number): Promise<DocumentResponse[]> {
    const rows = await this.repo.list(ctx, limit);
    return rows.map((row) => this.toResponse(row));
  }

  /**
   * Téléverse un fichier et enregistre ses métadonnées.
   *
   * @param ctx Contexte utilisateur et RLS.
   * @param input Organisation, catégorie et contenu fichier.
   * @returns Métadonnées de l'objet créé.
   */
  upload(ctx: TenantContext, input: UploadDocumentInput) {
    return this.uploadDocument.execute(ctx, input);
  }

  /**
   * Retourne le contenu d'un document uniquement après son analyse antivirus.
   *
   * @param ctx Contexte RLS actif.
   * @param id UUID du document.
   * @returns Flux privé et métadonnées de réponse.
   * @throws ConflictException tant que l'analyse n'a pas confirmé le fichier.
   */
  async download(ctx: TenantContext, id: string) {
    const document = await this.repo.findById(ctx, id);
    if (!document) throw new NotFoundException();
    if (document.scan_status !== 'clean') {
      throw new ConflictException(
        'Le document n’est pas encore disponible au téléchargement.',
      );
    }
    return {
      document,
      file: await this.storage.download(document.storage_key),
    };
  }

  private toResponse(row: DocumentsRow): DocumentResponse {
    return {
      id: row.id,
      name: row.original_filename,
      kind: row.kind,
      mimeType: row.mime_type,
      size: Number(row.size_bytes),
      scanStatus: row.scan_status,
      createdAt: row.created_at,
      url: `/v1/organizations/${row.organization_id}/documents/${row.id}/download`,
    };
  }
}
