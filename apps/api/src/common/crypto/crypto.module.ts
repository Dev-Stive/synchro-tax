/**
 * Rôle : Module global exposant `SecretEncryptionService` (chiffrement
 * AES-256-GCM des secrets stockés en base).
 *
 * Dépend de : `ConfigModule` (`session.secret`).
 *
 * À respecter :
 *   - `@Global()` — évite de réimporter dans chaque feature.
 *   - Un seul `SecretEncryptionService` (singleton — la clé est dérivée
 *     une fois au boot).
 */

import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { SecretEncryptionService } from './secret-encryption.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [SecretEncryptionService],
  exports: [SecretEncryptionService],
})
export class CryptoModule {}
