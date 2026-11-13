// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

import { ChangeContactChannel } from '@/components/auth/change-contact-form';

/**
 * Masque une valeur de contact pour l'affichage.
 *
 * - email : `amina@example.cm` → `am***@example.cm` (2 premiers chars
 *   visibles, reste masqué).
 * - phone : `+237655000000` → `+237****0000` (4 premiers + 2 derniers
 *   visibles, milieu masqué).
 *
 * ⚠️ **Pourquoi masquer ?** — si l'utilisateur partage son écran
 *    (screenshare Zoom, Meet) ou si quelqu'un regarde par-dessus son
 *    épaule, la nouvelle adresse (qui est censée être SECRÈTE jusqu'à
 *    confirmation) ne doit pas fuiter. Cohérent avec les patterns
 *    bancaires (« Code envoyé à +237****0000 »).
 *
 * @internal
 */
export function maskContact(value: string, channel: ChangeContactChannel): string {
  if (channel === 'email') {
    const atIndex = value.indexOf('@');
    if (atIndex <= 0) return value;
    const local = value.slice(0, atIndex);
    const domain = value.slice(atIndex);
    if (local.length <= 2) return `${local[0] ?? ''}***${domain}`;
    return `${local.slice(0, 2)}***${domain}`;
  }
  // phone — garder les 4 premiers + 2 derniers
  if (value.length <= 6) return value;
  const prefix = value.slice(0, 4);
  const suffix = value.slice(-2);
  const middle = '*'.repeat(Math.max(value.length - 6, 3));
  return `${prefix}${middle}${suffix}`;
}

/**
 * Vérifie si une date ISO 8601 est dans le futur (ou invalide →
 * considère `false` pour ne pas bloquer le bouton).
 *
 * @internal
 */
export function isInFuture(iso: string | undefined): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  return ts > Date.now();
}
