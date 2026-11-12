/**
 * Rôle : endpoints org-scoped de consultation, d'upload et de
 * téléchargement des documents métier.
 *
 * L'upload reçoit un seul fichier multipart (10 Mo maximum) et la
 * catégorie du document. La clé de stockage et l'identité du déposant
 * sont toujours générées côté serveur. Les téléchargements sont refusés
 * tant que le scan antivirus n'a pas marqué le document `clean`.
 *
 * Dépend de :
 *   - `./documents.service.ts`
 *   - `../../../common/decorators/current-context.decorator.ts`
 *   - guards session, organisation et permission
 *   - `../use-cases/upload-document.use-case.ts` (types et limite)
 *
 * Ressources touchées : table `documents` et bucket privé `guc-documents`.
 */

import {
  Body,
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';

import { CurrentContext } from '../../../common/decorators/current-context.decorator';
import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { OrganizationGuard } from '../../../common/guards/organization.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { SessionGuard } from '../../../common/guards/session.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import {
  DOCUMENT_KINDS,
  DOCUMENT_UPLOAD_MAX_BYTES,
  type UploadDocumentFile,
} from '../use-cases/upload-document.use-case';
import { DOCUMENTS_PERMISSIONS } from '../documents.permissions';
import { DocumentsService } from './documents.service';

const DocumentKindSchema = z.enum(DOCUMENT_KINDS).default('other');

@ApiTags('documents')
@ApiCookieAuth('sessionCookie')
@Controller('organizations/:organizationId/documents')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class DocumentsController {
  constructor(private readonly service: DocumentsService) {}

  /**
   * Liste les documents de l'organisation active.
   *
   * @param ctx Contexte enrichi par les guards et utilisé pour la RLS.
   * @param limit Limite demandée, bornée par le dépôt.
   * @returns Liste des métadonnées visibles dans l'organisation.
   */
  @Get()
  @RequirePermission(DOCUMENTS_PERMISSIONS.READ)
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiOperation({ summary: 'Lister les documents de l’organisation' })
  @ApiResponse({ status: 200, description: 'Liste des documents actifs.' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query('limit') limit?: string,
  ) {
    return this.service.list(ctx, Number(limit) || 50);
  }

  /**
   * Téléverse un document privé à importer ou à rattacher ultérieurement.
   *
   * @param ctx Contexte utilisateur/org validé par les guards.
   * @param organizationId UUID extrait du chemin, jamais du multipart.
   * @param kind Catégorie métier, `other` par défaut.
   * @param file Fichier multipart.
   * @returns Identifiant et métadonnées du document créé.
   */
  @Post()
  @RequirePermission(DOCUMENTS_PERMISSIONS.WRITE)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: DOCUMENT_UPLOAD_MAX_BYTES, files: 1 },
    }),
  )
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        kind: { type: 'string', enum: [...DOCUMENT_KINDS], default: 'other' },
      },
    },
  })
  @ApiOperation({
    summary: 'Importer un document dans une organisation',
    description:
      'Accepte PDF, images JPEG/PNG/WebP, texte/CSV et formats bureautiques ' +
      'courants (10 Mo maximum). Le fichier demeure privé et en attente ' +
      'd’analyse antivirus.',
  })
  @ApiResponse({ status: 201, description: 'Document importé.' })
  @ApiResponse({ status: 400, description: 'Fichier ou catégorie invalide.' })
  @ApiResponse({
    status: 403,
    description: 'Permission documents.write absente.',
  })
  @ApiResponse({ status: 413, description: 'Fichier supérieur à 10 Mo.' })
  async upload(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body('kind', new ZodValidationPipe(DocumentKindSchema))
    kind: z.infer<typeof DocumentKindSchema>,
    @UploadedFile() file: UploadDocumentFile | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Le fichier à importer est requis.');
    }
    return this.service.upload(ctx, { organizationId, kind, file });
  }

  /**
   * Télécharge le contenu uniquement si l'analyse antivirus est terminée.
   *
   * @param ctx Contexte RLS fourni par les guards.
   * @param id UUID du document.
   * @returns Flux en pièce jointe avec un nom déjà assaini.
   */
  @Get(':id/download')
  @RequirePermission(DOCUMENTS_PERMISSIONS.READ)
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Télécharger un document analysé' })
  @ApiResponse({ status: 200, description: 'Flux privé du document.' })
  @ApiResponse({ status: 409, description: 'Analyse antivirus en attente.' })
  async download(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    const { document, file } = await this.service.download(ctx, id);
    return new StreamableFile(file.stream, {
      type: file.contentType,
      length: file.contentLength,
      disposition: `attachment; filename="${document.original_filename.replaceAll('"', '')}"`,
    });
  }

  /**
   * Retourne les métadonnées d'un document existant.
   *
   * @param ctx Contexte RLS fourni par les guards.
   * @param id UUID du document.
   */
  @Get(':id')
  @RequirePermission(DOCUMENTS_PERMISSIONS.READ)
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Lire les métadonnées d’un document' })
  @ApiResponse({ status: 200, description: 'Métadonnées du document.' })
  async get(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.findById(ctx, id);
  }
}
