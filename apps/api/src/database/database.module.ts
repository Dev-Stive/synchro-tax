/**
 * Rôle : Module Nest exposant le pool pg et le runner transactionnel.
 * Marqué @Global() pour éviter d'être réimporté partout.
 *
 * Dépend de :
 *   - apps/api/src/database/pool.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * À respecter :
 *   - @Global() obligatoire — sinon chaque module doit le réimporter.
 *   - Exposer uniquement Pool et TenantContextRunner.
 */

import { Global, Module } from '@nestjs/common';
import { Pool, AdminPool } from './pool';
import { TenantContextRunner } from './tenant-context';

/**
 * Module base de données global.
 *
 * Expose :
 *   - `Pool` : pool pg singleton (fermeture propre via OnModuleDestroy)
 *   - `TenantContextRunner` : exécuteur transactionnel RLS-aware
 *
 * Ordre des providers : Pool AVANT TenantContextRunner (dépendance).
 */
@Global()
@Module({
  providers: [Pool, AdminPool, TenantContextRunner],
  exports: [Pool, TenantContextRunner],
})
export class DatabaseModule {}
