import {
  File02Icon,
  Money01Icon,
  Notification03Icon,
  Package01Icon,
  SecurityCheckIcon,
  Tag01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

export interface CapabilityCategoryPresentation {
  icon: IconSvgElement;
  badgeClassName: string;
}

const FALLBACK_PRESENTATION: CapabilityCategoryPresentation = {
  icon: Tag01Icon,
  badgeClassName: 'border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
};

export const CAPABILITY_CATEGORY_PRESENTATION: Record<string, CapabilityCategoryPresentation> = {
  payment: {
    icon: Money01Icon,
    badgeClassName:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  document: {
    icon: File02Icon,
    badgeClassName: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  notification: {
    icon: Notification03Icon,
    badgeClassName: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
  identity: {
    icon: SecurityCheckIcon,
    badgeClassName: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  inventory: {
    icon: Package01Icon,
    badgeClassName: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
  },
};

export function getCapabilityCategoryPresentation(
  category: string,
): CapabilityCategoryPresentation {
  return CAPABILITY_CATEGORY_PRESENTATION[category] ?? FALLBACK_PRESENTATION;
}
