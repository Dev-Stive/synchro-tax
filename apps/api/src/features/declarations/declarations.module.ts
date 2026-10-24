/**
 * Rôle : Module NestJS de la feature declarations. Importe DatabaseModule, CommonModule et expose les providers/controllers de toutes les tables de la feature. N'exporte que ce qui est réellement consommé par un autre module.
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/declarations.permissions.ts
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *
 * Ressources DB touchées : declaration_cases, declaration_events, declaration_review_flags
 *
 * À implémenter :
 *   - @Module({...}) export class DeclarationsModule
 *
 * À respecter :
 *   - N'exporter que ce qui est consommé par un autre module.
 *   - Feature module importé par AppModule (via AppModule.imports).
 *
 * Migrations d'origine : 0007_tax_declarations, 0016_declarations_advanced
 */
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CommonModule } from '../../common/common.module';

/** Module Declarations — providers/controllers à déclarer. */
@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [],
  controllers: [],
  exports: [],
})
export class DeclarationsModule {}
