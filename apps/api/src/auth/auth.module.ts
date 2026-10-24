/**
 * Rôle : Module Auth — point d'entrée compatible pour l'auth transverse (sessions, guards). Réexporte les guards communs et branche les stratégies futures (MFA, OIDC) sans dupliquer la logique.
 *
 * Dépend de :
 *   - apps/api/src/common/common.module.ts
 *
 * À implémenter :
 *   - @Module({...}) export class AuthModule
 */
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { CommonModule } from '../common/common.module';

/** Module Auth — providers/controllers à déclarer. */
@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [],
  controllers: [],
  exports: [],
})
export class AuthModule {}
