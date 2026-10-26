/**
 * Rôle : Chiffrement symétrique authentifié des secrets sensibles
 * stockés en base :
 *   - `mfa_factors.secret_reference` (Phase 3)
 *   - `integration_connections.secret_reference` (Phase 4)
 *   - `webhook_subscriptions.secret_reference` (Phase 4)
 *
 * Algorithme : AES-256-GCM (chiffrement + authentification en un seul
 * passage — un ciphertext altéré lève immédiatement, pas de silent
 * corruption).
 *
 * Dépend de :
 *   - `node:crypto` (createCipheriv, createDecipheriv, hkdfSync, randomBytes)
 *   - `ConfigService` (`session.secret` — matériau KDF)
 *
 * Ressources DB touchées : AUCUNE (chiffrement pur, pas d'I/O).
 *
 * ─── Format du ciphertext ─────────────────────────────────────────────
 *
 *   `enc:v1:<base64(iv|tag|ciphertext)>`
 *                    └ 12 o  └ 16 o   └ N o
 *
 *   - `enc:v1:` : magic + version. Permet d'ajouter `enc:v2:` pour un
 *     futur changement d'algorithme SANS casser les anciens ciphertexts
 *     (le `decrypt()` dispatchera sur la version).
 *   - `iv`      : 12 octets (NIST SP 800-38D pour GCM).
 *   - `tag`     : 16 octets (authentification GCM).
 *   - `cipher`  : longueur du plaintext.
 *
 * ─── Dérivation de clé ────────────────────────────────────────────────
 *
 * La clé AES-256 est dérivée de `SESSION_SECRET` via **HKDF-SHA256**
 * (info = `"mfa-secret-encryption"`). Ne PAS dériver directement
 * `SESSION_SECRET` : il sert aussi au HMAC des jetons de session
 * (`SessionTokenService`), et une même clé pour 2 usages est une
 * mauvaise pratique cryptographique. HKDF sépare les domaines.
 *
 * ⚠️ **La valeur `HKDF_INFO` ne doit JAMAIS changer** après le premier
 * déploiement en production — sinon tous les ciphertexts existants
 * deviennent indéchiffrables.
 *
 * ⚠️ **Rotation de `SESSION_SECRET`** : impossible sans re-chiffrer
 * tous les secrets AVANT de changer la variable. Procédure :
 *   1. Ajouter la NOUVELLE valeur sous `SESSION_SECRET_NEW`.
 *   2. Lancer `pnpm migrate:secrets --rotate` (re-chiffre avec la
 *      nouvelle clé, en vérifiant que l'ancienne déchiffre encore).
 *   3. Promouvoir `SESSION_SECRET_NEW` → `SESSION_SECRET`.
 *   4. Redémarrer.
 *
 * ─── Compatibilité legacy ─────────────────────────────────────────────
 *
 * `decrypt()` accepte une valeur sans préfixe (`enc:v1:` absent) et la
 * retourne **telle quelle**. Cela permet à une colonne pré-migration
 * (chiffrement en clair) de continuer à fonctionner — le worker
 * `migrate-secrets` la réécrit chiffrée en une passe (voir
 * `apps/api/scripts/migrate-secrets.ts`).
 *
 * À respecter :
 *   - `encrypt()` throw `TypeError` sur input non-string (jamais
 *     silencieux — un bug d'appel doit être visible en test).
 *   - `decrypt()` throw `Error` sur tag GCM invalide → **alarme**
 *     (compromission ou corruption DB), pas de fallback silencieux.
 *   - Aucun log du plaintext, aucune inclusion dans un message d'erreur.
 *   - Aucune dépendance circulaire : ne peut PAS dépendre d'un autre
 *     service feature, uniquement de `ConfigService`.
 *
 * Migration d'origine : 0019_channels_security
 */

import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AppConfiguration } from '../../config/configuration';

// ── Format ─────────────────────────────────────────────────────────────
const MAGIC_V1 = 'enc:v1:';
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;

// ── KDF ────────────────────────────────────────────────────────────────
/**
 * Info HKDF — NE JAMAIS modifier après le premier déploiement prod.
 * Toute modification rend les ciphertexts existants indéchiffrables.
 */
const HKDF_INFO = 'mfa-secret-encryption';

@Injectable()
export class SecretEncryptionService {
  private readonly logger = new Logger(SecretEncryptionService.name);
  private readonly key: Buffer;

  constructor(config: ConfigService<AppConfiguration, true>) {
    const sessionSecret = config.get('session.secret', { infer: true });
    if (typeof sessionSecret !== 'string' || sessionSecret.length < 32) {
      throw new Error(
        '[secret-encryption] SESSION_SECRET requis (≥ 32 chars) pour dériver la clé AES-256.',
      );
    }

    // HKDF-SHA256 : salt vide (SESSION_SECRET a déjà de l'entropie),
    // info fixe pour la séparation de domaines.
    this.key = Buffer.from(
      hkdfSync(
        'sha256',
        Buffer.from(sessionSecret, 'utf-8'),
        Buffer.alloc(0),
        HKDF_INFO,
        KEY_BYTES,
      ),
    );

    this.logger.log(
      `SecretEncryptionService initialisé (${ALGORITHM.toUpperCase()}, HKDF-SHA256, iv=${IV_BYTES}o, tag=${TAG_BYTES}o)`,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // API PUBLIQUE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Chiffre un plaintext UTF-8 et retourne la chaîne préfixée `enc:v1:…`.
   *
   * @param plaintext Valeur à chiffrer (ex. secret TOTP base32)
   * @returns Chaîne `enc:v1:<base64(iv|tag|ciphertext)>`
   * @throws TypeError si `plaintext` n'est pas une string
   */
  encrypt(plaintext: string): string {
    if (typeof plaintext !== 'string') {
      throw new TypeError('encrypt(): plaintext doit être une string');
    }
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf-8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    const payload = Buffer.concat([iv, tag, ciphertext]).toString('base64');
    return `${MAGIC_V1}${payload}`;
  }

  /**
   * Déchiffre une valeur produite par `encrypt()`.
   *
   * ⚠️ Legacy : si la valeur n'a pas le préfixe `enc:v1:`, elle est
   * retournée **telle quelle** — c'est du plaintext pré-migration. Un
   * `pg_dump` de cette colonne reste exploitable tant que
   * `migrate-secrets` n'a pas tourné.
   *
   * @param stored Chaîne `enc:v1:…` OU legacy plaintext
   * @returns Le plaintext UTF-8
   * @throws Error si le tag GCM est invalide (ciphertext altéré)
   */
  decrypt(stored: string): string {
    if (typeof stored !== 'string') {
      throw new TypeError('decrypt(): stored doit être une string');
    }
    if (!stored.startsWith(MAGIC_V1)) {
      // Legacy : stockage en clair pré-migration. Ne PAS logger — le
      // plaintext peut être un secret.
      return stored;
    }

    const payload = Buffer.from(stored.slice(MAGIC_V1.length), 'base64');
    if (payload.length < IV_BYTES + TAG_BYTES) {
      throw new Error('decrypt(): ciphertext tronqué (< IV + TAG attendus)');
    }

    const iv = payload.subarray(0, IV_BYTES);
    const tag = payload.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
    const ciphertext = payload.subarray(IV_BYTES + TAG_BYTES);

    const decipher = createDecipheriv(ALGORITHM, this.key, iv);
    decipher.setAuthTag(tag);

    try {
      return Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]).toString('utf-8');
    } catch (err) {
      this.logger.error(
        'decrypt(): tag GCM invalide — ciphertext potentiellement altéré ou SESSION_SECRET rotaté sans re-chiffrement.',
      );
      throw err;
    }
  }

  /**
   * Indique si une valeur est déjà chiffrée (`enc:v1:` présent).
   *
   * Utilisé par `migrate-secrets` pour le filtrage SQL
   * (`WHERE secret_reference NOT LIKE 'enc:v1:%'`) et par les
   * use-cases pour vérifier qu'un secret est bien chiffré avant
   * exposition.
   */
  isEncrypted(stored: string): boolean {
    return typeof stored === 'string' && stored.startsWith(MAGIC_V1);
  }

  /**
   * Vérifie que la clé courante peut déchiffrer un ciphertext.
   *
   * Utilisé par `/health/ready` : si SESSION_SECRET a été rotaté sans
   * re-chiffrement, tous les secrets deviennent indéchiffrables — le
   * health check doit renvoyer 503 pour empêcher le traffic d'arriver
   * (sinon les logins MFA échouent silencieusement pour tous les
   * utilisateurs).
   *
   * @param ciphertext Une valeur `enc:v1:…` déjà en base
   * @returns `true` si le déchiffrement réussit, `false` sinon
   */
  canDecrypt(ciphertext: string): boolean {
    try {
      this.decrypt(ciphertext);
      return true;
    } catch {
      return false;
    }
  }
}
