/**
 * Rôle : Module NestJS de la feature access-control. Importe DatabaseModule, CommonModule et expose les providers/controllers de toutes les tables de la feature. N'exporte que ce qui est réellement consommé par un autre module.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/access-control.permissions.ts
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *
 * Ressources DB touchées : roles, permissions, role_permissions, platform_role_assignments
 *
 * À implémenter :
 *   - @Module({...}) export class Access-controlModule
 *
 * À respecter :
 *   - N'exporter que ce qui est consommé par un autre module.
 *   - Feature module importé par AppModule (via AppModule.imports).
 *
 * Migrations d'origine : 0003_organizations_access
 */
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CommonModule } from '../../common/common.module';

/** Module AccessControl — providers/controllers à déclarer. */
@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [],
  controllers: [],
  exports: [],
})
export class AccessControlModule {}
