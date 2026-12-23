'use client';

import {
  CalculatorIcon,
  Globe02Icon,
  InformationCircleIcon,
  Shield01Icon,
  Store01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import type { TaxAuthorityResponseKind } from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';

/** Icône et variante communes aux badges des cinq types d’administration. */
export const TAX_AUTHORITY_KIND_PRESENTATION: Record<
  TaxAuthorityResponseKind,
  { icon: IconSvgElement; variant: 'default' | 'secondary' | 'outline' }
> = {
  tax: { icon: CalculatorIcon, variant: 'default' },
  customs: { icon: Globe02Icon, variant: 'secondary' },
  social_security: { icon: Shield01Icon, variant: 'secondary' },
  treasury: { icon: Store01Icon, variant: 'secondary' },
  other: { icon: InformationCircleIcon, variant: 'outline' },
};

/** Badge localisable du type d’administration fiscale. */
export function TaxAuthorityKindBadge({
  kind,
  label,
}: {
  kind: TaxAuthorityResponseKind;
  label: string;
}): React.JSX.Element {
  const { icon, variant } = TAX_AUTHORITY_KIND_PRESENTATION[kind];

  return (
    <Badge variant={variant}>
      <span className="inline-flex items-center gap-1">
        <HugeiconsIcon icon={icon} className="size-3 shrink-0" aria-hidden />
        <span className="truncate">{label}</span>
      </span>
    </Badge>
  );
}
