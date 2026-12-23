'use client';

import { CancelCircleIcon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type { CapabilityResponse } from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';

import { getCapabilityModePresentation } from './presentation';

/** Reusable, localized badges for a capability's runtime mode and enabled state. */
export function CapabilityModeBadge({ mode }: { mode: CapabilityResponse['mode'] }) {
  const t = useTranslations('integrations.capabilities');
  const presentation = getCapabilityModePresentation(mode);

  return (
    <Badge variant="outline" className={`gap-1.5 rounded-full ${presentation.badgeClassName}`}>
      <HugeiconsIcon icon={presentation.icon} className="size-3.5" aria-hidden />
      {t(`modes.${mode}`)}
    </Badge>
  );
}

/** Enabled state remains explicit in text as well as color and icon. */
export function CapabilityEnabledBadge({ enabled }: { enabled: boolean }) {
  const t = useTranslations('integrations.capabilities');

  return (
    <Badge variant={enabled ? 'default' : 'secondary'} className="gap-1.5 rounded-full">
      <HugeiconsIcon
        icon={enabled ? CheckmarkCircle02Icon : CancelCircleIcon}
        className="size-3.5"
        aria-hidden
      />
      {t(enabled ? 'status.enabled' : 'status.disabled')}
    </Badge>
  );
}
