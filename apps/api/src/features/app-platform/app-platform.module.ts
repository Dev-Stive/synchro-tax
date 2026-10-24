/**
 * Rôle : Module NestJS de la feature app-platform. Importe DatabaseModule, CommonModule et expose les providers/controllers de toutes les tables de la feature. N'exporte que ce qui est réellement consommé par un autre module.
 *
 * Dépend de :
 *   - apps/api/src/features/app-platform/app-platform.permissions.ts
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *
 * Ressources DB touchées : api_scopes, api_rate_limit_policies, app_listings, app_versions, app_credentials, app_installations, app_installation_events, app_access_tokens, oauth_authorization_codes, webhook_topics, webhook_subscriptions, webhook_deliveries, metafield_definitions, metafield_values, extension_points, app_extensions, app_plans, app_subscriptions
 *
 * À implémenter :
 *   - @Module({...}) export class App-platformModule
 *
 * À respecter :
 *   - N'exporter que ce qui est consommé par un autre module.
 *   - Feature module importé par AppModule (via AppModule.imports).
 *
 * Migrations d'origine : 0020_app_platform
 */
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CommonModule } from '../../common/common.module';

/** Module AppPlatform — providers/controllers à déclarer. */
@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [],
  controllers: [],
  exports: [],
})
export class AppPlatformModule {}
