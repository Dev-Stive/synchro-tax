/**
 * Rôle : Migration one-shot des secrets `secret_reference` stockés en
 * clair (pré-Phase 3) vers le format chiffré `enc:v1:…`.
 *
 * Traite : `mfa_factors.secret_reference`. Les tables
 * `integration_connections` et `webhook_subscriptions` seront ajoutées
 * ici quand leurs features seront générées (Phase 4) — même logique.
 *
 * Usage :
 *   pnpm migrate:secrets              # dry-run (affiche les comptes)
 *   pnpm migrate:secrets --apply      # applique réellement
 *   pnpm migrate:secrets --verify     # vérifie que tous les secrets
 *                                     # sont déchiffrables avec la clé
 *                                     # courante (health check manuel)
 *
 * Prérequis :
 *   - `DATABASE_URL_DIRECT` (rôle postgres, bypass RLS) — sinon la
 *     lecture multi-tenant est refusée.
 *   - `SESSION_SECRET` chargé via `env.ts` (validé au boot).
 *
 * ⚠️ Idempotent : peut être relancé sans effet secondaire. Ne touche
 * que les lignes `secret_reference IS NOT NULL AND NOT LIKE 'enc:v1:%'`.
 *
 * ⚠️ Si `--apply` est utilisé avec `SESSION_SECRET` différent de la
 * valeur qui a chiffré les secrets existants, les `decrypt()` futurs
 * échoueront. En cas de rotation, utiliser `--rotate` (non implémenté
 * ici — procédure : re-chiffrer avec nouvelle clé ET déchiffrer avec
 * l'ancienne dans le même process).
 *
 * Dépend de :
 *   - `ConfigService` (`database.directUrl`, `session.secret`)
 *   - `SecretEncryptionService`
 *
 * Ressources DB touchées : `mfa_factors` (UPDATE).
 */

import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import postgres from 'postgres';

import { AppModule } from '../src/app.module.js';
import { SecretEncryptionService } from '../src/common/crypto/secret-encryption.service.js';
import type { AppConfiguration } from '../src/config/configuration.js';

type Mode = 'dry-run' | 'apply' | 'verify';

async function main(): Promise<void> {
  const logger = new Logger('MigrateSecrets');
  const mode: Mode = process.argv.includes('--apply')
    ? 'apply'
    : process.argv.includes('--verify')
      ? 'verify'
      : 'dry-run';

  // Bootstrap contexte Nest SANS HTTP — uniquement la DI + config.
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  const config = app.get<ConfigService<AppConfiguration, true>>(ConfigService);
  const directUrl = config.get('database.directUrl', { infer: true });
  const encryption = app.get(SecretEncryptionService);

  if (!directUrl) {
    throw new Error(
      'DATABASE_URL_DIRECT manquant — requis pour bypass RLS en migration.',
    );
  }

  // Client SQL direct (rôle owner, bypass RLS). PAS le Pool de l'API
  // (qui est en rôle guc_api, RLS enforced).
  const sql = postgres(directUrl, { max: 1, prepare: false });

  try {
    logger.log(`Mode : ${mode.toUpperCase()}`);

    // ── Mode verify : confirm que la clé courante déchiffre tout ────
    if (mode === 'verify') {
      const rows = await sql<{ id: string; secret_reference: string }[]>`
        SELECT id, secret_reference
          FROM mfa_factors
         WHERE secret_reference IS NOT NULL
           AND secret_reference LIKE 'enc:v1:%'
      `;
      let failed = 0;
      for (const r of rows) {
        if (!encryption.canDecrypt(r.secret_reference)) {
          logger.error(`✗ Déchiffrement échoué : mfa_factors.id=${r.id}`);
          failed++;
        }
      }
      logger.log(
        `Vérification : ${rows.length - failed}/${rows.length} déchiffrables`,
      );
      if (failed > 0) process.exitCode = 1;
      return;
    }

    // ── Mode dry-run et apply : compte les lignes à migrer ──────────
    const toMigrate = await sql<{ id: string; secret_reference: string }[]>`
      SELECT id, secret_reference
        FROM mfa_factors
       WHERE secret_reference IS NOT NULL
         AND secret_reference NOT LIKE 'enc:v1:%'
    `;
    logger.log(`${toMigrate.length} ligne(s) à migrer (mfa_factors)`);

    if (mode === 'dry-run') {
      logger.log('Dry-run terminé. Relancez avec --apply pour migrer.');
      return;
    }

    // ── Mode apply : chiffre + UPDATE en transaction par ligne ───────
    let migrated = 0;
    let skipped = 0;

    await sql.begin(async (tx) => {
      for (const row of toMigrate) {
        // Re-check intra-transaction : un autre worker a pu migrer
        // entre le SELECT et l'UPDATE.
        const [current] = await tx<{ secret_reference: string }[]>`
          SELECT secret_reference
            FROM mfa_factors
           WHERE id = ${row.id}
             AND secret_reference IS NOT NULL
             AND secret_reference NOT LIKE 'enc:v1:%'
        `;
        if (!current) {
          skipped++;
          continue;
        }

        const encrypted = encryption.encrypt(current.secret_reference);
        await tx`
          UPDATE mfa_factors
             SET secret_reference = ${encrypted}
           WHERE id = ${row.id}
             AND secret_reference = ${current.secret_reference}
        `;
        migrated++;
      }
    });

    logger.log(
      `✓ Migration terminée : ${migrated} migrée(s), ${skipped} ignorée(s) (déjà chiffrées ou courses)`,
    );
  } finally {
    await sql.end();
    await app.close();
  }
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error('[migrate-secrets] Échec :', err);
  process.exit(1);
});
