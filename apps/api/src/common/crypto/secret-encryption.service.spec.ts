/**
 * Rôle : Tests unitaires de `SecretEncryptionService`. Aucune DB.
 *
 * Vérifie :
 *   - encrypt() produit `enc:v1:<base64>` déterministe en longueur
 *   - decrypt(encrypt(x)) === x (round-trip)
 *   - decrypt(legacy) retourne la valeur telle quelle (compat migration)
 *   - decrypt() throw sur ciphertext altéré (tag GCM invalide)
 *   - decrypt() throw sur ciphertext tronqué
 *   - encrypt() throw TypeError sur non-string
 *   - isEncrypted() vrai/faux
 *   - canDecrypt() vrai/faux
 *   - deux encrypt() du même plaintext produisent des ciphertexts
 *     DIFFÉRENTS (IV aléatoire) — propriété de sécurité
 *
 * Dépend de : `secret-encryption.service.ts`.
 *
 * Ressources DB touchées : AUCUNE.
 *
 * Migration d'origine : 0019_channels_security
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SecretEncryptionService } from './secret-encryption.service';

function makeConfig(secret: string = 'a'.repeat(48)) {
  return {
    get: vi.fn().mockReturnValue(secret),
  };
}

describe('SecretEncryptionService', () => {
  let service: SecretEncryptionService;

  beforeEach(() => {
    service = new SecretEncryptionService(makeConfig() as never);
  });

  // ── Encrypt / Decrypt ────────────────────────────────────────────────

  it('encrypt produit une chaîne préfixée `enc:v1:`', () => {
    const out = service.encrypt('hello');
    expect(out).toMatch(/^enc:v1:[A-Za-z0-9+/=]+$/);
  });

  it('round-trip : decrypt(encrypt(x)) === x', () => {
    for (const plain of [
      '',
      'a',
      'JBSWY3DPEHPK3PXP',
      'ñ€𝕏',
      'x'.repeat(1000),
    ]) {
      expect(service.decrypt(service.encrypt(plain))).toBe(plain);
    }
  });

  it('deux encrypt() du même plaintext → ciphertexts différents (IV aléatoire)', () => {
    const c1 = service.encrypt('same-plaintext');
    const c2 = service.encrypt('same-plaintext');
    expect(c1).not.toBe(c2);
    // Les deux déchiffrent correctement
    expect(service.decrypt(c1)).toBe('same-plaintext');
    expect(service.decrypt(c2)).toBe('same-plaintext');
  });

  it('encrypt() throw TypeError sur non-string', () => {
    expect(() => service.encrypt(123 as never)).toThrow(TypeError);
    expect(() => service.encrypt(null as never)).toThrow(TypeError);
  });

  // ── Compatibilité legacy ─────────────────────────────────────────────

  it('decrypt(legacy plaintext) retourne la valeur telle quelle', () => {
    // Pas de préfixe `enc:v1:` → considéré comme legacy pré-migration.
    expect(service.decrypt('JBSWY3DPEHPK3PXP')).toBe('JBSWY3DPEHPK3PXP');
    expect(service.decrypt('')).toBe('');
  });

  // ── Robustesse / altération ──────────────────────────────────────────

  it('decrypt throw sur ciphertext altéré (tag GCM invalide)', () => {
    const valid = service.encrypt('hello');
    // Flip 1 byte au milieu du ciphertext
    const buf = Buffer.from(valid, 'utf-8');
    buf[buf.length - 1] = buf[buf.length - 1] ^ 0xff;
    const corrupted = buf.toString('utf-8');
    expect(() => service.decrypt(corrupted)).toThrow();
  });

  it('decrypt throw sur ciphertext tronqué', () => {
    // Un payload < IV(12) + TAG(16) = 28 octets ne peut pas être valide.
    expect(() => service.decrypt('enc:v1:AAAA')).toThrow(/tronqué/);
  });

  it('decrypt throw si SESSION_SECRET a changé (tag invalide)', () => {
    const c = service.encrypt('hello');
    const other = new SecretEncryptionService(
      makeConfig('b'.repeat(48)) as never,
    );
    expect(() => other.decrypt(c)).toThrow();
  });

  // ── Helpers ──────────────────────────────────────────────────────────

  it('isEncrypted détecte le préfixe', () => {
    expect(service.isEncrypted(service.encrypt('x'))).toBe(true);
    expect(service.isEncrypted('plain')).toBe(false);
    expect(service.isEncrypted('')).toBe(false);
    expect(service.isEncrypted(null as never)).toBe(false);
  });

  it('canDecrypt retourne true/false selon la validité', () => {
    const valid = service.encrypt('hello');
    expect(service.canDecrypt(valid)).toBe(true);

    const bad = Buffer.from(valid, 'utf-8');
    bad[bad.length - 1] = bad[bad.length - 1] ^ 0xff;
    expect(service.canDecrypt(bad.toString('utf-8'))).toBe(false);
  });

  // ── Bootstrap ────────────────────────────────────────────────────────

  it('throw au démarrage si SESSION_SECRET < 32 chars', () => {
    expect(
      () => new SecretEncryptionService(makeConfig('short') as never),
    ).toThrow(/SESSION_SECRET requis/);
  });
});
