'use client';

import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import type { RuleResponse } from '@workspace/contracts';
import { MoneyAmount } from '@/components/common/money-amount';
import { ReferenceLink } from '@/components/tables/factory';
import { SUPPORTED_CURRENCIES } from '@/lib/constants/config';
import { resourceOverlayPath } from '@/lib/constants/routes';

import { TaxJsonKeyLabel } from '../tax-json-value-preview';
import {
  getTaxCalculatorFieldLabelKey,
  getTaxCalculatorFields,
  isTaxCalculatorCode,
} from './presentation';

/**
 * Référence localisée d’un calculateur et paramètres utiles à la règle.
 *
 * @module features/tax/calculators/rule-summary
 */

interface TaxRuleCalculatorSummaryProps {
  /** Calculateur facultatif associé à la règle. */
  calculator: RuleResponse['calculator'];
}

/** Affiche uniquement le nom localisé et le lien vers le calculateur. */
export function TaxRuleCalculatorSummary({ calculator }: TaxRuleCalculatorSummaryProps) {
  const t = useTranslations('admin.tax.calculators');
  if (!calculator) {
    return <span className="text-muted-foreground text-sm">{t('values.notSpecified')}</span>;
  }

  const localized = isTaxCalculatorCode(calculator.code);
  return (
    <ReferenceLink
      href={resourceOverlayPath('tax.calculators', { mode: 'view', id: calculator.code })}
      className="inline-flex min-w-0"
    >
      <span className="truncate text-sm font-medium">
        {localized ? t(`catalog.${calculator.code}.name`) : calculator.code}
      </span>
    </ReferenceLink>
  );
}

interface TaxRuleCalculatorParametersProps {
  /** Calculateur dont les paramètres sont présentés. */
  calculator: RuleResponse['calculator'];
  /** Devise du pays auquel la règle s’applique. */
  currencyCode?: string | null;
}

const CALCULATOR_PARAMETER_KEYS = [
  'standardRate',
  'minimumAmount',
  'minimumRate',
  'minimumBase',
  'atRate',
  'reducedRate',
  'reducedRateCondition',
  'exemptionRules',
] as const;

const MINIMUM_BASE_TRANSLATIONS = {
  turnover: 'values.minimumBases.turnover',
  monthly_turnover: 'keys.monthly_turnover',
  annual_turnover: 'values.minimumBases.annualTurnover',
  taxable_profit: 'keys.taxable_profit',
} as const;

const PERCENTAGE_PARAMETER_KEYS = new Set([
  'atRate',
  'at_rate',
  'minimumRate',
  'minimum_rate',
  'standardRate',
  'rate',
  'rate_percent',
  'reducedRate',
  'reduced_rate',
]);

const AMOUNT_PARAMETER_KEYS = new Set([
  'annualTurnoverThreshold',
  'minimumAmount',
  'minimum_amount',
  'amount',
  'fixed',
  'threshold',
]);

/** Retire récursivement les valeurs absentes sans écarter `0` ni `false`. */
function removeEmptyJsonValues(value: unknown): unknown | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') return value.trim() ? value : undefined;
  if (Array.isArray(value)) {
    const items = value.flatMap((item) => {
      const filtered = removeEmptyJsonValues(item);
      return filtered === undefined ? [] : [filtered];
    });
    return items.length > 0 ? items : undefined;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value).flatMap(([key, child]) => {
      const filtered = removeEmptyJsonValues(child);
      return filtered === undefined ? [] : [[key, filtered] as const];
    });
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  }
  return value;
}

/** Présente dans la fiche les seuls paramètres renseignés et pris en charge. */
export function TaxRuleCalculatorParameters({
  calculator,
  currencyCode,
}: TaxRuleCalculatorParametersProps) {
  const tCalculator = useTranslations('admin.tax.calculators');
  const tRules = useTranslations('admin.tax.rules.json');
  const tCommon = useTranslations('common.jsonValuePreview');
  const locale = useLocale();
  if (!calculator) return null;

  const supportedFields = new Set(getTaxCalculatorFields(calculator.code));
  const parameterEntries = CALCULATOR_PARAMETER_KEYS.flatMap((key) => {
    if (!supportedFields.has(key)) return [];
    const value = removeEmptyJsonValues(calculator[key]);
    return value === undefined ? [] : [[key, value] as const];
  });
  if (parameterEntries.length === 0) return null;

  const currency = SUPPORTED_CURRENCIES.find(({ code }) => code === currencyCode)?.code;

  const renderScalar = (value: string | number | boolean, key: string): ReactNode => {
    if (typeof value === 'boolean') {
      return <span>{tCommon(value ? 'values.true' : 'values.false')}</span>;
    }

    if (typeof value === 'string' && Object.hasOwn(MINIMUM_BASE_TRANSLATIONS, value)) {
      return (
        <span>
          {tRules(MINIMUM_BASE_TRANSLATIONS[value as keyof typeof MINIMUM_BASE_TRANSLATIONS])}
        </span>
      );
    }

    const numericValue =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value)
          ? Number(value)
          : undefined;
    if (numericValue === undefined || !Number.isFinite(numericValue)) {
      return <span className="wrap-break-word">{value}</span>;
    }

    if (PERCENTAGE_PARAMETER_KEYS.has(key)) {
      const fraction =
        key === 'rate_percent'
          ? numericValue / 100
          : Math.abs(numericValue) > 1
            ? numericValue / 100
            : numericValue;
      return (
        <span className="tabular-nums">
          {new Intl.NumberFormat(locale, {
            style: 'percent',
            maximumFractionDigits: 4,
          }).format(fraction)}
        </span>
      );
    }

    if (AMOUNT_PARAMETER_KEYS.has(key) && currency) {
      return <MoneyAmount amount={String(value)} currency={currency} locale={locale} size="sm" />;
    }

    return (
      <span className="tabular-nums">
        {new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(numericValue)}
      </span>
    );
  };

  const renderValue = (value: unknown, key: string): ReactNode => {
    if (Array.isArray(value)) {
      return (
        <ul className="space-y-2">
          {value.map((item, index) => (
            <li key={`${key}-${index}`}>{renderValue(item, String(index))}</li>
          ))}
        </ul>
      );
    }
    if (value !== null && typeof value === 'object') {
      return (
        <dl className="border-border/60 grid gap-2 border-s-2 ps-3">
          {Object.entries(value).map(([nestedKey, nestedValue]) => (
            <div key={nestedKey} className="grid min-w-0 gap-1">
              <dt className="text-muted-foreground text-xs">
                <TaxJsonKeyLabel name={nestedKey} />
              </dt>
              <dd className="min-w-0 text-sm font-medium">{renderValue(nestedValue, nestedKey)}</dd>
            </div>
          ))}
        </dl>
      );
    }
    if (value === null || value === undefined) return null;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return renderScalar(value, key);
    }
    return null;
  };

  return (
    <section className="space-y-3">
      <h4 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
        {tCalculator('detail.sections.parameters')}
      </h4>
      <dl className="grid gap-3 sm:grid-cols-2">
        {parameterEntries.map(([key, value]) => (
          <div
            key={key}
            className="bg-muted/20 border-border/60 min-w-0 space-y-1 rounded-sm border p-3"
          >
            <dt className="text-muted-foreground text-xs font-medium">
              {tCalculator(getTaxCalculatorFieldLabelKey(key))}
            </dt>
            <dd className="min-w-0 text-sm font-medium">{renderValue(value, key)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

TaxRuleCalculatorSummary.displayName = 'TaxRuleCalculatorSummary';
TaxRuleCalculatorParameters.displayName = 'TaxRuleCalculatorParameters';
