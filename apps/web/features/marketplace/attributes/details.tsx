'use client';

/**
 * Carte de lecture d'une définition d'attribut globale.
 */

import { PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type { AttributeDefinitionResponse } from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';

import { JsonValuePreview } from '@/components/common/json-value-preview';

export interface AttributeDefinitionDetailsProps {
  /** Définition présentée dans la carte. */
  definition: AttributeDefinitionResponse;
  /** Ouvre le formulaire de modification. */
  onEdit: () => void;
}

/**
 * Affiche les informations réutilisables d'une définition.
 *
 * @param props Définition et action d'édition.
 * @returns Carte de définition avec valeurs de choix formatées en tableau.
 */
export function AttributeDefinitionDetails({
  definition,
  onEdit,
}: AttributeDefinitionDetailsProps) {
  const t = useTranslations('marketplace.attributes');

  return (
    <article className="border-border/70 bg-card/60 flex min-w-0 flex-col gap-4 rounded-lg border p-4">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{definition.name}</h2>
          <code className="text-muted-foreground mt-1 block break-all font-mono text-xs">
            {definition.code}
          </code>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline">{t(`valueTypes.${definition.valueType}`)}</Badge>
            <Badge variant={definition.isActive ? 'default' : 'secondary'}>
              {t(definition.isActive ? 'status.active' : 'status.inactive')}
            </Badge>
            {definition.isRequired && <Badge variant="outline">{t('status.required')}</Badge>}
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onEdit}>
          <HugeiconsIcon icon={PencilEdit01Icon} className="size-4" aria-hidden />
          {t('actions.edit')}
        </Button>
      </div>
      <dl className="text-muted-foreground grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt>{t('fields.sortOrder')}</dt>
          <dd className="text-foreground mt-1 font-mono">{definition.sortOrder}</dd>
        </div>
        <div>
          <dt>{t('fields.updatedAt')}</dt>
          <dd className="text-foreground mt-1">
            {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
              new Date(definition.updatedAt),
            )}
          </dd>
        </div>
      </dl>
      {definition.possibleValues && definition.possibleValues.length > 0 && (
        <JsonValuePreview label={t('fields.possibleValues')} value={definition.possibleValues} />
      )}
    </article>
  );
}
