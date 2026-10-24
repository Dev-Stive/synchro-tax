/**
 * Rôle : Module Supabase côté serveur. Crée UNE SEULE instance du client
 * `service_role` via une factory NestJS qui consomme `ConfigService`
 * (pattern `useFactory` + `inject: [ConfigService]`).
 *
 * Dépend de :
 *   - apps/api/src/supabase/supabase.client.ts (token SUPABASE_CLIENT)
 *   - apps/api/src/supabase/storage.service.ts
 *   - apps/api/src/config/configuration.ts (namespace `supabase`)
 *
 * À respecter :
 *   - `service_role` = bypass RLS. Usage strictement limité à Storage.
 *   - Auth reste locale (table `users`) tant que D-017 n'est pas tranchée.
 *   - Le module n'est PAS `@Global()` : seuls les modules qui en ont
 *     besoin (documents, purge) l'importent explicitement.
 *   - La factory reçoit `ConfigService` typé sur `AppConfiguration`.
 */

import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';

import type { AppConfiguration } from '../config/configuration';
import { StorageService } from './storage.service';
import { GucSupabaseClient, SUPABASE_CLIENT } from './supabase.client';

/**
 * Module Supabase — expose uniquement `StorageService`.
 *
 * Le client `service_role` est créé une seule fois au démarrage et
 * partagé via le token `SUPABASE_CLIENT`. Les paramètres viennent du
 * namespace `supabase` de `configuration()` (validés par Zod dans `env.ts`).
 *
 * ⚠️ `service_role` bypass RLS : ce module ne doit être importé que par
 * les modules qui en ont réellement besoin.
 */
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: SUPABASE_CLIENT,
      inject: [ConfigService],
      useFactory: (
        config: ConfigService<AppConfiguration, true>,
      ): GucSupabaseClient => {
        const logger = new Logger('SupabaseClientFactory');
        const url = config.get('supabase.url', { infer: true });
        const serviceRoleKey = config.get('supabase.serviceRoleKey', {
          infer: true,
        });

        // Défense en profondeur : env.ts a déjà validé, mais on échoue
        // explicitement si la config n'a pas été chargée (ordre AppModule).
        if (!url || !serviceRoleKey) {
          throw new Error(
            '[guc:supabase] configuration supabase.url / serviceRoleKey absente',
          );
        }

        logger.log(`Client Supabase créé (url=${url})`);

        return createClient(url, serviceRoleKey, {
          auth: {
            // Usage purement serveur : pas de session à persister.
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
          global: {
            headers: {
              // Trace les appels Storage dans les logs Supabase.
              'x-application-name': 'guc-api',
            },
          },
        });
      },
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class SupabaseModule {}
