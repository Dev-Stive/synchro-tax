import type { SessionResponseDto } from '@workspace/contracts';

import { httpRequest } from '@/lib/api/client';
import { newIdempotencyKey } from '@/lib/utils/id';

/**
 * Enregistre ou désélectionne l'organisation active dans la session courante côté serveur.
 *
 * L'API exige une clé d'idempotence pour cette mutation `PATCH`. Une clé
 * distincte est générée pour chaque sélection; les tentatives de la même
 * requête HTTP peuvent ainsi être dédupliquées par le backend.
 *
 * @param organizationId - Identifiant accessible à activer, ou `null` pour le désélectionner.
 * @returns La session courante mise à jour par l'API.
 * @throws L'erreur API normalisée si la mise à jour est refusée ou échoue.
 */
export function setCurrentSessionOrganization(
  organizationId: string | null,
): Promise<SessionResponseDto> {
  return httpRequest<SessionResponseDto>('/v1/me/sessions/current/organization', {
    method: 'PATCH',
    body: { organizationId },
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  });
}
