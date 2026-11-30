'use client';

/**
 * Formulaire de création et de modification d'une définition d'attribut
 * globale, partagée par tous les types de produits du scope sélectionné.
 */

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';

import type {
  AttributeDefinitionResponse,
  CreateAttributeDefinitionRequest,
  ProductTypeResponseScope,
  UpdateAttributeDefinitionRequest,
} from '@workspace/contracts';
import { Button } from '@workspace/ui/components/button';
import { Checkbox } from '@workspace/ui/components/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { Input } from '@workspace/ui/components/input';

import { FormField } from '@/components/form/form-field';

const ATTRIBUTE_VALUE_TYPES = [
  'text',
  'number',
  'color',
  'select',
  'multiselect',
  'boolean',
] as const satisfies readonly AttributeDefinitionResponse['valueType'][];

export interface AttributeDefinitionFormDialogProps {
  /** Scope auquel la définition sera rattachée. */
  scope: ProductTypeResponseScope;
  /** Définition modifiée, ou `null` pour créer une nouvelle entrée. */
  definition: AttributeDefinitionResponse | null;
  /** Contrôle l'ouverture du dialogue. */
  open: boolean;
  /** Indique qu'une mutation est en cours. */
  isPending: boolean;
  /** Erreur de validation ou de soumission affichée dans le dialogue. */
  error?: string | null;
  /** Ferme ou ouvre le dialogue. */
  onOpenChange: (open: boolean) => void;
  /** Transmet le corps validé à la mutation de création. */
  onCreate: (body: CreateAttributeDefinitionRequest) => void;
  /** Transmet le corps validé à la mutation de modification. */
  onUpdate: (body: UpdateAttributeDefinitionRequest) => void;
}

/**
 * Dialogue contrôlé pour gérer les champs modifiables d'une définition.
 *
 * Le code et le type restent immuables après création; seuls les attributs
 * descriptifs et les paramètres de présentation sont éditables.
 *
 * @param props Scope, valeur initiale, état du dialogue et callbacks.
 * @returns Formulaire accessible de définition d'attribut.
 */
export function AttributeDefinitionFormDialog({
  scope,
  definition,
  open,
  isPending,
  error,
  onOpenChange,
  onCreate,
  onUpdate,
}: AttributeDefinitionFormDialogProps) {
  const t = useTranslations('marketplace.attributes');
  const productTypeT = useTranslations('marketplace.productTypes');
  const [code, setCode] = useState(definition?.code ?? '');
  const [name, setName] = useState(definition?.name ?? '');
  const [valueType, setValueType] = useState<AttributeDefinitionResponse['valueType']>(
    definition?.valueType ?? 'text',
  );
  const [possibleValuesText, setPossibleValuesText] = useState(
    definition?.possibleValues?.join('\n') ?? '',
  );
  const [isRequired, setIsRequired] = useState(definition?.isRequired ?? false);
  const [isActive, setIsActive] = useState(definition?.isActive ?? true);
  const [sortOrder, setSortOrder] = useState(String(definition?.sortOrder ?? 0));
  const [validationError, setValidationError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);

    const trimmedCode = code.trim();
    const trimmedName = name.trim();
    if (!definition && !/^[a-z][a-z0-9_]{1,39}$/.test(trimmedCode)) {
      setValidationError(t('form.invalidCode'));
      return;
    }
    if (!trimmedName) {
      setValidationError(t('form.nameRequired'));
      return;
    }

    const numericSortOrder = Number(sortOrder);
    if (!Number.isInteger(numericSortOrder) || numericSortOrder < 0 || numericSortOrder > 32767) {
      setValidationError(t('form.invalidSortOrder'));
      return;
    }

    const usesChoices = valueType === 'select' || valueType === 'multiselect';
    const possibleValues = usesChoices
      ? possibleValuesText
          .split(/\r?\n/)
          .map((value) => value.trim())
          .filter(Boolean)
      : null;
    if (usesChoices && !possibleValues?.length) {
      setValidationError(t('form.possibleValuesRequired'));
      return;
    }
    if (
      possibleValues &&
      (possibleValues.length > 50 ||
        possibleValues.some((value) => value.length > 100) ||
        new Set(possibleValues).size !== possibleValues.length)
    ) {
      setValidationError(t('form.invalidPossibleValues'));
      return;
    }

    if (definition) {
      const body: UpdateAttributeDefinitionRequest = {
        name: trimmedName,
        possibleValues,
        isRequired,
        isActive,
        sortOrder: numericSortOrder,
      };
      onUpdate(body);
      return;
    }

    const body: CreateAttributeDefinitionRequest = {
      code: trimmedCode,
      name: trimmedName,
      valueType,
      possibleValues,
      isRequired,
      isActive,
      sortOrder: numericSortOrder,
    };
    onCreate(body);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(definition ? 'form.editTitle' : 'form.createTitle')}</DialogTitle>
          <DialogDescription>
            {t('form.description', { scope: productTypeT(`scopes.${scope}`) })}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <div className="space-y-4">
            <FormField
              id="attribute-definition-code"
              label={t('form.code')}
              description={t('form.codeDescription')}
            >
              <Input
                id="attribute-definition-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                maxLength={40}
                readOnly={Boolean(definition)}
                required
              />
            </FormField>
            <FormField id="attribute-definition-name" label={t('form.name')} required>
              <Input
                id="attribute-definition-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                required
              />
            </FormField>
            <FormField
              id="attribute-definition-type"
              label={t('form.valueType')}
              description={t('form.valueTypeDescription')}
            >
              <select
                id="attribute-definition-type"
                value={valueType}
                onChange={(event) => {
                  const nextValueType = ATTRIBUTE_VALUE_TYPES.find(
                    (candidate) => candidate === event.currentTarget.value,
                  );
                  if (nextValueType) setValueType(nextValueType);
                }}
                disabled={Boolean(definition)}
                className="border-input bg-background ring-offset-background focus-visible:ring-ring h-10 w-full rounded-md border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {ATTRIBUTE_VALUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`valueTypes.${type}`)}
                  </option>
                ))}
              </select>
            </FormField>
            {(valueType === 'select' || valueType === 'multiselect') && (
              <FormField
                id="attribute-definition-values"
                label={t('form.possibleValues')}
                description={t('form.possibleValuesDescription')}
              >
                <textarea
                  id="attribute-definition-values"
                  value={possibleValuesText}
                  onChange={(event) => setPossibleValuesText(event.target.value)}
                  placeholder={t('form.possibleValuesPlaceholder')}
                  rows={5}
                  className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2"
                />
              </FormField>
            )}
            <FormField id="attribute-definition-sort-order" label={t('form.sortOrder')}>
              <Input
                id="attribute-definition-sort-order"
                type="number"
                min={0}
                max={32767}
                step={1}
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
                required
              />
            </FormField>
            <label className="flex items-start gap-3">
              <Checkbox
                checked={isRequired}
                onCheckedChange={(checked) => setIsRequired(checked === true)}
              />
              <span>
                <span className="block text-sm font-medium">{t('form.required')}</span>
                <span className="text-muted-foreground mt-1 block text-xs leading-5">
                  {t('form.requiredDescription')}
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3">
              <Checkbox
                checked={isActive}
                onCheckedChange={(checked) => setIsActive(checked === true)}
              />
              <span>
                <span className="block text-sm font-medium">{t('form.active')}</span>
                <span className="text-muted-foreground mt-1 block text-xs leading-5">
                  {t('form.activeDescription')}
                </span>
              </span>
            </label>
          </div>
          {(validationError || error) && (
            <p className="text-destructive text-sm" role="alert">
              {validationError ?? error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={isPending}>
              {t(isPending ? 'form.saving' : 'form.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
