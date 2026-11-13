/**
 * Rôle : tests unitaires de l'upload de documents. Vérifie l'écriture
 * privée, l'insertion des métadonnées, les validations et la compensation
 * de stockage si la base refuse la création.
 */

import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DocumentsRepository } from '../documents/documents.repository';
import { StorageService } from '../../../supabase/storage.service';
import { UploadDocumentUseCase } from './upload-document.use-case';

const OWNER_ID = '123e4567-e89b-42d3-a456-426614174000';
const ORGANIZATION_ID = '123e4567-e89b-42d3-b456-426614174001';
const FILE_BUFFER = Buffer.from('%PDF-1.7\nsample document');

describe('UploadDocumentUseCase', () => {
  const documents = {
    createUploaded: vi.fn(),
  };
  const storage = {
    upload: vi.fn(),
    delete: vi.fn(),
  };
  let useCase: UploadDocumentUseCase;

  beforeEach(() => {
    vi.clearAllMocks();
    documents.createUploaded.mockResolvedValue({
      id: '123e4567-e89b-42d3-b456-426614174002',
      original_filename: 'tax-document.pdf',
      size_bytes: String(FILE_BUFFER.length),
      mime_type: 'application/pdf',
      scan_status: 'pending',
    });
    useCase = new UploadDocumentUseCase(
      documents as unknown as DocumentsRepository,
      storage as unknown as StorageService,
    );
  });

  it('stocke le contenu privé puis crée ses métadonnées', async () => {
    const result = await useCase.execute(
      { userId: OWNER_ID, organizationIds: [ORGANIZATION_ID] },
      {
        organizationId: ORGANIZATION_ID,
        kind: 'supporting_document',
        file: {
          buffer: FILE_BUFFER,
          mimetype: 'application/pdf',
          originalname: '../../tax-document.pdf',
          size: FILE_BUFFER.length,
        },
      },
    );

    expect(storage.upload).toHaveBeenCalledOnce();
    expect(documents.createUploaded).toHaveBeenCalledWith(
      { userId: OWNER_ID, organizationIds: [ORGANIZATION_ID] },
      expect.objectContaining({
        organizationId: ORGANIZATION_ID,
        uploadedBy: OWNER_ID,
        kind: 'supporting_document',
        originalFilename: 'tax-document.pdf',
        mimeType: 'application/pdf',
        sizeBytes: FILE_BUFFER.length,
      }),
    );
    expect(result).toMatchObject({
      name: 'tax-document.pdf',
      mimeType: 'application/pdf',
      scanStatus: 'pending',
    });
  });

  it('refuse un format non pris en charge avant le stockage', async () => {
    await expect(
      useCase.execute(
        { userId: OWNER_ID, organizationIds: [ORGANIZATION_ID] },
        {
          organizationId: ORGANIZATION_ID,
          kind: 'other',
          file: {
            buffer: FILE_BUFFER,
            mimetype: 'text/html',
            originalname: 'payload.html',
            size: FILE_BUFFER.length,
          },
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('supprime le fichier si la création SQL échoue', async () => {
    const databaseError = new Error('database unavailable');
    documents.createUploaded.mockRejectedValue(databaseError);

    await expect(
      useCase.execute(
        { userId: OWNER_ID, organizationIds: [ORGANIZATION_ID] },
        {
          organizationId: ORGANIZATION_ID,
          kind: 'other',
          file: {
            buffer: FILE_BUFFER,
            mimetype: 'application/pdf',
            originalname: 'document.pdf',
            size: FILE_BUFFER.length,
          },
        },
      ),
    ).rejects.toBe(databaseError);

    expect(storage.upload).toHaveBeenCalledOnce();
    expect(storage.delete).toHaveBeenCalledOnce();
  });
});
