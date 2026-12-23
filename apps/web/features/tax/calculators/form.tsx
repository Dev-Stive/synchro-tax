'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { JsonValueEditorDialog } from '@/components/common/json-value-editor-dialog';
import type { JsonPreviewValue } from '@/components/common/json-value-preview';
import { ResourceFormField as FormField } from '@/components/form/form-field';
import { TaxJsonValuePreview } from '@/features/tax/tax-json-value-preview';
import { Input } from '@workspace/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';

import {
  getTaxCalculatorFields,
  getTaxCalculatorFieldLabelKey,
  getTaxCalculatorScalar,
  isTaxCalculatorCode,
  TAX_CALCULATOR_CODES,
  TAX_CALCULATOR_DESCRIPTION_KEYS,
  TAX_CALCULATOR_NAME_KEYS,
  type TaxCalculatorObject,
} from './presentation';

interface TaxCalculatorFormProps {
  value: TaxCalculatorObject;
  onChange: (value: TaxCalculatorObject) => void;
  disabled?: boolean;
}

/** Edits a calculator code and only the optional parameters it supports. */
export function TaxCalculatorForm({ value, onChange, disabled = false }: TaxCalculatorFormProps) {
  const t = useTranslations('admin.tax.calculators');
  const codeValue = getTaxCalculatorScalar(value, 'code');
  const code = typeof codeValue === 'string' && isTaxCalculatorCode(codeValue) ? codeValue : '';
  const fields = useMemo(() => (code ? getTaxCalculatorFields(code) : []), [code]);

  const updateField = (key: string, fieldValue: JsonPreviewValue | undefined) => {
    const next = { ...value };
    if (fieldValue === undefined || fieldValue === '') {
      delete next[key];
    } else {
      next[key] = fieldValue;
    }
    onChange(next);
  };

  const updateCode = (selected: string | null) => {
    if (!selected || !isTaxCalculatorCode(selected)) return;
    onChange({ code: selected });
  };

  const numericField = (field: string, min?: number, max?: number) => (
    <FormField
      key={field}
      id={`calculator-${field}`}
      label={t(getTaxCalculatorFieldLabelKey(field))}
    >
      <Input
        id={`calculator-${field}`}
        type="number"
        step="any"
        min={min}
        max={max}
        value={getTaxCalculatorScalar(value, field) ?? ''}
        onChange={(event) =>
          updateField(field, event.target.value === '' ? undefined : Number(event.target.value))
        }
        disabled={disabled}
      />
    </FormField>
  );

  return (
    <div className="space-y-4">
      <Select value={code} onValueChange={updateCode} disabled={disabled}>
        <SelectTrigger id="calculator-code" className="h-12 w-full">
          <SelectValue placeholder={t('form.selectCalculator')} />
        </SelectTrigger>
        <SelectContent>
          {TAX_CALCULATOR_CODES.map((candidate) => (
            <SelectItem key={candidate} value={candidate}>
              {t(TAX_CALCULATOR_NAME_KEYS[candidate])}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {code && (
        <div className="bg-muted/30 border-border/60 rounded-sm border p-3">
          <p className="text-sm font-medium">{t(TAX_CALCULATOR_NAME_KEYS[code])}</p>
          <p className="text-muted-foreground mt-1 text-sm">
            {t(TAX_CALCULATOR_DESCRIPTION_KEYS[code])}
          </p>
        </div>
      )}

      {fields.includes('standardRate') && numericField('standardRate', 0, 1)}
      {fields.includes('minimumAmount') && numericField('minimumAmount', 0)}
      {fields.includes('minimumRate') && numericField('minimumRate', 0, 1)}
      {fields.includes('atRate') && numericField('atRate', 0, 1)}
      {fields.includes('reducedRate') && numericField('reducedRate', 0, 1)}

      {fields.includes('minimumBase') && (
        <FormField id="calculator-minimumBase" label={t('form.fields.minimumBase')}>
          <Select
            value={String(getTaxCalculatorScalar(value, 'minimumBase') ?? '')}
            onValueChange={(selected) => updateField('minimumBase', selected ?? undefined)}
            disabled={disabled}
          >
            <SelectTrigger id="calculator-minimumBase">
              <SelectValue placeholder={t('form.selectValue')} />
            </SelectTrigger>
            <SelectContent>
              {(['turnover', 'monthly_turnover', 'annual_turnover', 'taxable_profit'] as const).map(
                (base) => (
                  <SelectItem key={base} value={base}>
                    {t(`values.minimumBase.${base}`)}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </FormField>
      )}

      {fields.includes('reducedRateCondition') && (
        <FormField
          id="calculator-reducedRateCondition"
          label={t('form.fields.reducedRateCondition')}
        >
          <JsonValueEditorDialog
            label={t('form.fields.reducedRateCondition')}
            value={toObject(value.reducedRateCondition)}
            onChange={(condition) => updateField('reducedRateCondition', condition)}
            disabled={disabled}
          />
          {value.reducedRateCondition !== undefined && (
            <TaxJsonValuePreview
              label={t('form.fields.reducedRateCondition')}
              value={value.reducedRateCondition}
            />
          )}
        </FormField>
      )}

      {fields.includes('exemptionRules') && (
        <FormField id="calculator-exemptionRules" label={t('form.fields.exemptionRules')}>
          <JsonValueEditorDialog
            label={t('form.fields.exemptionRules')}
            value={toObject(value.exemptionRules)}
            onChange={(rules) => updateField('exemptionRules', rules)}
            disabled={disabled}
          />
          {value.exemptionRules !== undefined && (
            <TaxJsonValuePreview
              label={t('form.fields.exemptionRules')}
              value={value.exemptionRules}
            />
          )}
        </FormField>
      )}
    </div>
  );
}

function toObject(value: JsonPreviewValue | undefined): Record<string, JsonPreviewValue> {
  return value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value
    : {};
}

TaxCalculatorForm.displayName = 'TaxCalculatorForm';
