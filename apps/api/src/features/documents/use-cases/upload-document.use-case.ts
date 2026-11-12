/**
 * Rôle : orchestre l'upload d'un document métier dans le bucket privé,
 * puis l'enregistrement de ses métadonnées dans `documents`.
 *
 * L'objet est écrit avant la ligne SQL. Si l'insertion échoue, le cas
 * d'usage tente de supprimer le fichier afin d'éviter les objets orphelins.
 * Les documents restent au statut `pending` jusqu'à leur analyse antivirus;
 * ils ne doivent pas être servis par URL signée avant le statut `clean`.
 *
 * Dépend de :
 *   - `../documents/documents.repository.ts` (`DocumentsRepository`)
 *   - `../../../supabase/storage.service.ts` (`StorageService`)
 *   - `node:crypto` (UUID et SHA-256)
 *
 * Ressources touchées : bucket privé `guc-documents`, table `documents`.
 */

import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { Readable } from 'node:stream';

import type { TenantContext } from '../../../database/tenant-context';
import { StorageService } from '../../../supabase/storage.service';
import {
  DocumentsRepository,
  type DocumentsRow,
} from '../documents/documents.repository';

export const DOCUMENT_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

export const DOCUMENT_KINDS = [
  'receipt',
  'invoice_pdf',
  'supporting_document',
  'identity_document',
  'payment_receipt',
  'declaration_proof',
  'other',
] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DOCUMENT_UPLOAD_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

/** Structure attendue du fichier multipart parsé par Multer. */
export interface UploadDocumentFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

/** Entrée validée par le contrôleur pour l'upload générique. */
export interface UploadDocumentInput {
  organizationId: string;
  kind: DocumentKind;
  file: UploadDocumentFile | undefined;
}

/** Métadonnées de fichier retournées au client. */
export interface UploadDocumentResult {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  url: string;
  scanStatus: DocumentsRow['scan_status'];
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeFilename(filename: string): string {
  const cleaned = basename(filename.replaceAll('\\', '/'))
    .split('')
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .trim()
    .slice(0, 255);
  return cleaned || 'document';
}

/**
 * Enregistre un document d'organisation sans accepter de clé de stockage
 * ni d'identifiant depuis le client.
 */
@Injectable()
export class UploadDocumentUseCase {
  private readonly logger = new Logger(UploadDocumentUseCase.name);

  constructor(
    private readonly documents: DocumentsRepository,
    private readonly storage: StorageService,
  ) {}

  /**
   * Stocke le contenu privé, calcule son empreinte et crée les métadonnées.
   *
   * @param ctx Contexte de session fourni par les guards.
   * @param input Organisation cible, catégorie et fichier multipart validés.
   * @returns Identifiant du document et métadonnées d'interface.
   * @throws UnauthorizedException si la session n'est pas présente.
   * @throws BadRequestException si le fichier ou son type est invalide.
   */
  async execute(
    ctx: TenantContext,
    input: UploadDocumentInput,
  ): Promise<UploadDocumentResult> {
    if (!ctx.userId) {
      throw new UnauthorizedException('Une session valide est requise.');
    }
    if (!UUID_PATTERN.test(input.organizationId)) {
      throw new BadRequestException('Organisation invalide.');
    }

    const { file } = input;
    if (
      !file ||
      !Buffer.isBuffer(file.buffer) ||
      file.size <= 0 ||
      file.size !== file.buffer.length ||
      file.size > DOCUMENT_UPLOAD_MAX_BYTES
    ) {
      throw new BadRequestException(
        'Choisissez un document valide de 10 Mo maximum.',
      );
    }

    const mimeType = file.mimetype.toLowerCase();
    if (!DOCUMENT_UPLOAD_MIME_TYPES.has(mimeType)) {
      throw new BadRequestException(
        'Le format du document n’est pas pris en charge.',
      );
    }

    const id = randomUUID();
    const sha256 = createHash('sha256').update(file.buffer).digest('hex');
    const storageKey = StorageService.buildKey(
      'organizations',
      input.organizationId.toLowerCase(),
      'documents',
      id,
      sha256,
    );
    const originalFilename = safeFilename(file.originalname);

    await this.storage.upload(storageKey, Readable.from([file.buffer]), {
      contentType: mimeType,
      cacheControl: '3600',
    });

    let document: DocumentsRow;
    try {
      document = await this.documents.createUploaded(ctx, {
        id,
        organizationId: input.organizationId.toLowerCase(),
        uploadedBy: ctx.userId,
        kind: input.kind,
        originalFilename,
        mimeType,
        sizeBytes: file.size,
        sha256,
        storageKey,
      });
    } catch (cause) {
      try {
        await this.storage.delete(storageKey);
      } catch (cleanupError) {
        this.logger.error(
          `Suppression de l’objet orphelin impossible (document=${id}).`,
          cleanupError instanceof Error ? cleanupError.stack : undefined,
        );
      }
      throw cause;
    }

    return {
      id: document.id,
      name: document.original_filename,
      size: Number(document.size_bytes),
      mimeType: document.mime_type,
      url: `/v1/organizations/${input.organizationId}/documents/${document.id}/download`,
      scanStatus: document.scan_status,
    };
  }
}
