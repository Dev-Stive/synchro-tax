import {
  CheckmarkCircle02Icon,
  Clock01Icon,
  Plug01Icon,
  PuzzleIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import type { CapabilityResponse } from '@workspace/contracts';

/** Runtime modes accepted by the API and used by capability forms. */
export const CAPABILITY_MODES = [
  'live',
  'sandbox',
  'assisted',
  'disabled',
] as const satisfies readonly CapabilityResponse['mode'][];

export interface CapabilityModePresentation {
  /** Icon paired with the translated mode label. */
  icon: IconSvgElement;
  /** Semantic color classes; visible text remains the accessible status label. */
  badgeClassName: string;
}

/** Visual tokens for each supported runtime mode. */
export const CAPABILITY_MODE_PRESENTATION: Record<
  CapabilityResponse['mode'],
  CapabilityModePresentation
> = {
  live: {
    icon: CheckmarkCircle02Icon,
    badgeClassName:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  sandbox: {
    icon: Plug01Icon,
    badgeClassName: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  assisted: {
    icon: PuzzleIcon,
    badgeClassName: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  disabled: {
    icon: Clock01Icon,
    badgeClassName: 'border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
  },
};

/** Returns the design tokens for a mode from the OpenAPI response union. */
export function getCapabilityModePresentation(
  mode: CapabilityResponse['mode'],
): CapabilityModePresentation {
  return CAPABILITY_MODE_PRESENTATION[mode];
}
