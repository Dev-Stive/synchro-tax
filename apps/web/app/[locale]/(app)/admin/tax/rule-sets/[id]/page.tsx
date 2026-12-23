/**
 * Redirige l’ancienne route directe vers la fiche canonique en overlay.
 *
 * Les détails et actions restent ainsi accessibles dans le contexte du
 * catalogue, sans maintenir une seconde implémentation de la fiche.
 */
import { redirect } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { adminPaths, overlayPath } from '@/lib/constants/routes';

/** Conserve les anciens liens tout en ouvrant la fiche dans le registre Tax. */
export default async function TaxRuleSetDetailRoute({
  params,
}: {
  params: Promise<{ locale: Locale; id: string }>;
}) {
  const { id, locale } = await params;
  redirect({ href: overlayPath(adminPaths.taxRuleSets, { mode: 'view', id }), locale });
}
