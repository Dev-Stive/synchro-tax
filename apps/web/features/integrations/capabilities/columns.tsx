'use client';

import { Badge } from '@workspace/ui/components/badge';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import type { CapabilityResponse } from '@workspace/contracts';
import { getCapabilityModePresentation } from './presentation';

export function CapabilityModeBadge({ mode }: { mode: CapabilityResponse['mode'] }) {
  const t = useTranslations('integrations.capabilities');
  const presentation = getCapabilityModePresentation(mode);
  return (
    <Badge variant="outline" className={presentation.badgeClassName}>
      <HugeiconsIcon icon={presentation.icon} className="mr-1 size-3.5" aria-hidden />
      {mode}
    </Badge>
  );
}

export function CapabilityEnabledBadge({ enabled }: { enabled: boolean }) {
  const t = useTranslations('integrations.capabilities');
  return (
    <Badge variant={enabled ? 'default' : 'secondary'}>{enabled ? 'Active' : 'Inactive'}</Badge>
  );
}
