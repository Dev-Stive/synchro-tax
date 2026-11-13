/**
 * Rôle : module NestJS des documents métier. Regroupe les contrôleurs,
 * dépôts et cas d'usage qui gèrent l'import et l'accès aux pièces
 * justificatives, en s'appuyant sur le stockage privé partagé.
 *
 * Dépend de :
 *   - `DatabaseModule` pour les accès SQL avec RLS
 *   - `CommonModule` pour les guards et pipes applicatifs
 *   - `SupabaseModule` pour le stockage objet privé
 *
 * Ressources touchées : table `documents`, bucket `guc-documents`.
 */
import { Module } from '@nestjs/common';

import { CommonModule } from '../../common/common.module';
import { DatabaseModule } from '../../database/database.module';
import { SupabaseModule } from '../../supabase/supabase.module';
import { UploadDocumentUseCase } from './use-cases/upload-document.use-case';
import { DocumentsController } from './documents/documents.controller';
import { DocumentsRepository } from './documents/documents.repository';
import { DocumentsService } from './documents/documents.service';

@Module({
  imports: [DatabaseModule, CommonModule, SupabaseModule],
  controllers: [DocumentsController],
  providers: [DocumentsRepository, DocumentsService, UploadDocumentUseCase],
  exports: [DocumentsService],
})
export class DocumentsModule {}
