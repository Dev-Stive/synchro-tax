import type { SessionResponseDto } from '@workspace/contracts';

import { httpRequest } from '@/lib/api/client';

export function setCurrentSessionOrganization(organizationId: string): Promise<SessionResponseDto> {
  return httpRequest<SessionResponseDto>('/v1/me/sessions/current/organization', {
    method: 'PATCH',
    body: { organizationId },
  });
}
