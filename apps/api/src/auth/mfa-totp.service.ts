/**
 * Rôle : Enrôlement et vérification MFA TOTP (RFC 6238) pour les
 * facteurs `mfa_factors.kind = 'totp'`. Implémentation autonome sans
 * dépendance externe (RFC 4226 + 6238 sur `node:crypto`).
 *
 * Dépend de : `node:crypto` uniquement (createHmac, randomBytes,
 * timingSafeEqual).
 *
 * Ressources DB touchées : AUCUNE (le secret est chiffré/référencé en
 * base via `mfa_factors.secret_reference`, géré par le use-case).
 *
 * À implémenter :
 *   - `generateSecret(): string` — 32 caractères base32, 160 bits d'entropie
 *   - `buildOtpAuthUri(params): string` — URI `otpauth://totp/…` pour QR code
 *   - `verifyCode(secret, code, window=1): boolean` — vérifie avec ±window×30s
 *
 * À respecter :
 *   - Secret : 20 octets aléatoires (160 bits) encodés base32 — taille
 *     recommandée RFC 4226 §4, compatible Google Authenticator, Authy,
 *     1Password, etc.
 *   - Algorithme : HMAC-SHA1 (défaut universel des authenticators).
 *     SHA256/512 supportés par certains mais pas tous → on s'en tient
 *     à SHA1 pour la compatibilité.
 *   - Période : 30 secondes. Digits : 6. Fenêtre par défaut : ±1
 *     (tolère ±30 s de dérive d'horloge — suffit pour 99,9 % des
 *     utilisateurs). Au-delà, la dérive indique une horloge cassée.
 *   - Comparaison : `timingSafeEqual` (constante en temps).
 *   - `verifyCode()` ne lève jamais — retourne `false`.
 *   - Base32 sans padding (RFC 4648 §6) — requis par tous les
 *     authenticators mobiles.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import { Injectable, Logger } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Alphabet base32 RFC 4648 §6 (sans padding). */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Taille du secret en octets — 20 octets = 160 bits (RFC 4226 §4). */
const SECRET_BYTES = 20;

/** Période TOTP en secondes (RFC 6238 §5.2, valeur par défaut). */
const PERIOD_SECONDS = 30;

/** Nombre de chiffres du code (RFC 6238 §5.2, valeur par défaut). */
const DIGITS = 6;

/** Algorithme HMAC (compatibilité universelle). */
const ALGORITHM = 'sha1' as const;

/**
 * Paramètres de `buildOtpAuthUri()`.
 */
export interface OtpAuthParams {
  /** Compte affiché dans l'application d'authentification (email ou login). */
  readonly accountName: string;
  /** Nom de l'émetteur affiché (« GUC » par défaut). */
  readonly issuer?: string;
  /** Secret base32 (retourné par `generateSecret()`). */
  readonly secret: string;
}

@Injectable()
export class MfaTotpService {
  private readonly logger = new Logger(MfaTotpService.name);

  constructor() {
    this.logger.log(
      `MfaTotpService initialisé (RFC 6238, SHA1, ${DIGITS} chiffres, ${PERIOD_SECONDS}s)`,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // API PUBLIQUE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Génère un secret TOTP aléatoire.
   *
   * @returns Secret base32 (32 caractères, sans padding) — à stocker
   *          **chiffré ou référencé** (`mfa_factors.secret_reference`),
   *          jamais en clair en base.
   *
   * @example
   * ```ts
   * const secret = this.mfa.generateSecret();
   * // => "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" (32 caractères)
   * ```
   */
  generateSecret(): string {
    const buffer = randomBytes(SECRET_BYTES);
    return base32Encode(buffer);
  }

  /**
   * Construit une URI `otpauth://` pour générer le QR code d'enrôlement.
   *
   * Format (Google Authenticator Key URI Format v1) :
   * ```
   * otpauth://totp/{issuer}:{account}?secret=…&issuer=…&algorithm=SHA1&digits=6&period=30
   * ```
   *
   * ⚠️ Le `label` encode `issuer:account` en une seule passe
   * (`encodeURIComponent` du littéral complet) — ne PAS encoder `issuer`
   * et `account` séparément puis les recoller avec `:`, sinon le `:` du
   * séparateur serait lui aussi encodé (`%3A`) et Google Authenticator
   * refuserait l'URI. La partie `issuer=` en query string est encodée
   * indépendamment, c'est correct.
   *
   * @param params Compte, émetteur (défaut `GUC`), secret base32
   * @returns URI `otpauth://` prête pour un QR code
   *
   * @example
   * ```ts
   * buildOtpAuthUri({ accountName: 'amina@example.cm', secret: 'JBSW…' })
   * // otpauth://totp/GUC%3Aamina%40example.cm?secret=…&issuer=GUC&…
   * ```
   */
  buildOtpAuthUri(params: OtpAuthParams): string {
    const issuer = params.issuer ?? 'GUC';
    const label = encodeURIComponent(`${issuer}:${params.accountName}`);
    const issuerEncoded = encodeURIComponent(issuer);

    return (
      `otpauth://totp/${label}` +
      `?secret=${params.secret}` +
      `&issuer=${issuerEncoded}` +
      `&algorithm=${ALGORITHM.toUpperCase()}` +
      `&digits=${DIGITS}` +
      `&period=${PERIOD_SECONDS}`
    );
  }

  /**
   * Vérifie un code TOTP à 6 chiffres contre un secret.
   *
   * Fenêtre glissante : accepte les codes générés à `-window`, `0` et
   * `+window` périodes autour de « maintenant ». Avec `window=1`
   * (défaut), un code reste valide ≈ 90 s (30 s avant + 30 s pendant
   * + 30 s après sa génération légitime) — assez pour absorber la
   * dérive d'horloge d'un téléphone non synchronisé.
   *
   * ⚠️ **Ne lève jamais** : retourne `false` sur secret invalide,
   * code mal formé, ou code incorrect. Le use-case traduit `false` en
   * `401 auth.mfa_invalid`.
   *
   * ⚠️ Le code est comparé avec `timingSafeEqual` (constante en temps)
   * pour empêcher les timing attacks — un attaquant ne peut pas deviner
   * combien de chiffres sont corrects avant de recevoir un refus.
   *
   * @param secret Secret base32 du facteur (`mfa_factors.secret_reference`)
   * @param code   Code à 6 chiffres fourni par l'utilisateur
   * @param window Nombre de périodes de tolérance de part et d'autre
   *               (défaut 1). Plage raisonnable : 0 (strict) à 2 (±60 s).
   * @returns `true` si le code est valide dans la fenêtre
   */
  verifyCode(secret: string, code: string, window = 1): boolean {
    if (typeof secret !== 'string' || secret.length === 0) return false;
    if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)) return false;

    let secretBuffer: Buffer;
    try {
      secretBuffer = base32Decode(secret);
    } catch {
      this.logger.debug('verifyCode(): secret base32 invalide');
      return false;
    }
    if (secretBuffer.length === 0) return false;

    const counter = Math.floor(Date.now() / 1000 / PERIOD_SECONDS);
    const codeBuffer = Buffer.from(code, 'utf-8');

    // On teste chaque contre-valeur (window) avec timingSafeEqual.
    // Même si on accumule les résultats, l'attaquant ne peut pas
    // distinguer une période d'une autre car toutes les comparaisons
    // sont constantes en temps et le nombre d'itérations est fixe.
    let matched = false;
    for (let offset = -window; offset <= window; offset++) {
      const expected = generateHotp(secretBuffer, BigInt(counter + offset));
      const expectedBuffer = Buffer.from(expected, 'utf-8');
      if (
        codeBuffer.length === expectedBuffer.length &&
        timingSafeEqual(codeBuffer, expectedBuffer)
      ) {
        matched = true;
      }
    }
    return matched;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHME TOTP (RFC 4226 + RFC 6238)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * HOTP : génère un code à 6 chiffres à partir d'un secret et d'un compteur
 * (RFC 4226 §5.3). TOTP = HOTP(secret, floor(now / 30)).
 *
 * Étapes :
 *   1. HMAC-SHA1(secret, counterBytes64)
 *   2. Dynamic truncation : offset = lastByte & 0x0F ; code 31 bits
 *   3. code % 10^6, padding à 6 chiffres
 */
function generateHotp(secret: Buffer, counter: bigint): string {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(counter);

  const hmac = createHmac(ALGORITHM, secret).update(counterBuffer).digest();

  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % 10 ** DIGITS;
  return otp.toString().padStart(DIGITS, '0');
}

/**
 * Encode un Buffer en base32 RFC 4648 §6 (sans padding).
 * Utilisé uniquement pour produire le secret stocké.
 */
function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

/**
 * Décode une chaîne base32 RFC 4648 §6 (avec ou sans padding) en Buffer.
 *
 * @throws Error si la chaîne contient un caractère hors alphabet
 */
function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '');
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      throw new Error(`Caractère base32 invalide : "${char}"`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}
