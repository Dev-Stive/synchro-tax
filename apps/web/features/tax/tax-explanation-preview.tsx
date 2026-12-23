'use client';

/**
 * Présente les étapes de calcul du moteur avec formules, substitutions et libellés localisés.
 *
 * @module features/tax/tax-explanation-preview
 */
import { Badge } from '@workspace/ui/components/badge';
import { useLocale, useTranslations } from 'next-intl';

import { MoneyAmount } from '@/components/common/money-amount';
import { SUPPORTED_CURRENCIES } from '@/lib/constants/config';

import { TaxJsonKeyLabel } from './tax-json-value-preview';

const OPERATION_TRANSLATIONS = {
  percentage_with_regime: 'operations.percentage_with_regime',
  corporate_tax: 'operations.corporate_tax',
  minimum_tax: 'operations.minimum_tax',
  tax_due: 'operations.tax_due',
  vat_standard: 'operations.vat_standard',
  vat_total: 'operations.vat_total',
  employee_pension: 'operations.employee_pension',
  employer_pension: 'operations.employer_pension',
  family_benefits: 'operations.family_benefits',
  work_accidents: 'operations.work_accidents',
  employee_amount: 'operations.employee_amount',
  employer_amount: 'operations.employer_amount',
  total_amount: 'operations.total_amount',
  percentage: 'operations.percentage',
  progressive_bracket: 'operations.progressive_bracket',
  progressive: 'operations.progressive',
  rate: 'operations.rate',
  add: 'operations.add',
  subtract: 'operations.subtract',
  multiply: 'operations.multiply',
  divide: 'operations.divide',
  min: 'operations.min',
  max: 'operations.max',
  round: 'operations.round',
  input_rounding: 'operations.input_rounding',
  result: 'operations.result',
} as const;

const DESCRIPTION_TRANSLATIONS = {
  percentage_with_regime: 'descriptions.percentage_with_regime',
  corporate_tax: 'descriptions.corporate_tax',
  minimum_tax: 'descriptions.minimum_tax',
  tax_due: 'descriptions.tax_due',
  vat_standard: 'descriptions.vat_standard',
  vat_total: 'descriptions.vat_total',
  employee_pension: 'descriptions.employee_pension',
  employer_pension: 'descriptions.employer_pension',
  family_benefits: 'descriptions.family_benefits',
  work_accidents: 'descriptions.work_accidents',
  employee_amount: 'descriptions.employee_amount',
  employer_amount: 'descriptions.employer_amount',
  total_amount: 'descriptions.total_amount',
  percentage: 'descriptions.percentage',
  progressive_bracket: 'descriptions.progressive_bracket',
  progressive: 'descriptions.progressiveStep',
  rate: 'descriptions.rateStep',
  add: 'descriptions.add',
  subtract: 'descriptions.subtract',
  multiply: 'descriptions.multiply',
  divide: 'descriptions.divide',
  min: 'descriptions.min',
  max: 'descriptions.max',
  round: 'descriptions.roundStep',
  input_rounding: 'descriptions.input_rounding',
  result: 'descriptions.result',
} as const;

const FORMULA_FUNCTION_TRANSLATIONS = {
  floor: 'formulaFunctions.floor',
  max: 'formulaFunctions.max',
  min: 'formulaFunctions.min',
  progressive_scale: 'formulaFunctions.progressive_scale',
  round: 'formulaFunctions.round',
  sum: 'formulaFunctions.sum',
} as const;

/** Représentation d'une étape émise par le moteur de calcul. */
export type TaxExplanationStep = Readonly<Record<string, string>>;

/** Props du rendu localisé des explications déterministes du moteur. */
export interface TaxExplanationPreviewProps {
  /** Titre visible et accessible du groupe d'étapes. */
  label: string;
  /** Étapes de calcul retournées par l'API, dans leur ordre d'exécution. */
  steps: readonly TaxExplanationStep[];
  /** Code devise optionnel de la règle, utilisé pour les montants de résultat. */
  currencyCode?: string | null;
  /** Classes additionnelles du conteneur. */
  className?: string;
}

/**
 * Affiche les opérations avec leur description localisée, leur formule et
 * l'équation numérique réellement évaluée par le moteur.
 *
 * @param props Libellé, étapes du moteur et devise facultative.
 * @returns Liste accessible des étapes de calcul.
 */
export function TaxExplanationPreview({
  label,
  steps,
  currencyCode,
  className,
}: TaxExplanationPreviewProps) {
  const locale = useLocale();
  const t = useTranslations('admin.tax.rules.json.explanation');
  const currency = SUPPORTED_CURRENCIES.find(({ code }) => code === currencyCode)?.code;

  return (
    <section aria-label={label} className={className}>
      <h4 className="mb-2 text-sm font-semibold">{label}</h4>
      <ol className="space-y-3">
        {steps.map((step, index) => {
          const operationKey =
            OPERATION_TRANSLATIONS[step.operation as keyof typeof OPERATION_TRANSLATIONS];
          const descriptionKey =
            DESCRIPTION_TRANSLATIONS[step.operation as keyof typeof DESCRIPTION_TRANSLATIONS];
          const value = step.value;

          return (
            <li
              key={`${step.step ?? index}-${step.operation ?? 'step'}`}
              className="border-border/70 bg-card space-y-3 rounded-lg border p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground text-xs">
                    {t('stepLabel', { step: step.step ?? String(index + 1) })}
                  </span>
                  <Badge variant="outline">
                    {operationKey ? t(operationKey) : (step.operation ?? t('unknownOperation'))}
                  </Badge>
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums">
                  {value && currency ? (
                    <MoneyAmount amount={value} currency={currency} locale={locale} size="sm" />
                  ) : (
                    formatAmount(value ?? '', locale)
                  )}
                </div>
              </div>

              <p className="text-muted-foreground text-sm">
                {descriptionKey ? t(descriptionKey) : (step.description ?? '')}
              </p>

              {step.formula && (
                <div className="space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">{t('formula')}</p>
                  <code
                    dir="ltr"
                    className="bg-muted/60 block overflow-x-auto rounded-md px-2.5 py-2 text-sm"
                  >
                    {renderFormula(step.formula, t)}
                  </code>
                </div>
              )}

              {step.calculation && (
                <div className="space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">{t('substitution')}</p>
                  <code
                    dir="ltr"
                    className="bg-muted/60 block overflow-x-auto rounded-md px-2.5 py-2 text-sm"
                  >
                    {formatEquation(step.calculation, locale)}
                  </code>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function renderFormula(
  formula: string,
  t: ReturnType<typeof useTranslations<'admin.tax.rules.json.explanation'>>,
) {
  return formula
    .split(/([A-Za-z][A-Za-z0-9_]*|[×+−÷=*/(),])/g)
    .filter(Boolean)
    .map((part, index) => {
      if (/^[A-Za-z][A-Za-z0-9_]*$/.test(part)) {
        const translationKey =
          FORMULA_FUNCTION_TRANSLATIONS[part as keyof typeof FORMULA_FUNCTION_TRANSLATIONS] ??
          OPERATION_TRANSLATIONS[part as keyof typeof OPERATION_TRANSLATIONS];
        return translationKey ? (
          <bdi key={`${part}-${index}`} dir="auto">
            {t(translationKey)}
          </bdi>
        ) : (
          <bdi key={`${part}-${index}`} dir="auto">
            <TaxJsonKeyLabel name={part} />
          </bdi>
        );
      }

      return <span key={`${part}-${index}`}>{part}</span>;
    });
}

function formatEquation(equation: string, locale: string) {
  return equation.replace(/-?\d+(?:\.\d+)?/g, (raw) => formatLocalizedNumber(raw, locale));
}

function formatAmount(value: string, locale: string) {
  return formatLocalizedNumber(value, locale, 2);
}

function formatLocalizedNumber(value: string, locale: string, minimumFractionDigits = 0) {
  const match = value.match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!match) return value;

  const sign = match[1] ?? '';
  const integer = match[2];
  if (integer === undefined) return value;
  const rawFraction = match[3] ?? '';
  const fraction = rawFraction.padEnd(Math.max(rawFraction.length, minimumFractionDigits), '0');
  const numberFormat = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
    useGrouping: true,
  });
  const formattedInteger = numberFormat.format(BigInt(integer));
  const minusSign = sign
    ? (numberFormat.formatToParts(-1n).find((part) => part.type === 'minusSign')?.value ?? '-')
    : '';
  if (!fraction) return `${minusSign}${formattedInteger}`;

  const decimalSeparator =
    new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === 'decimal')
      ?.value ?? '.';
  const digitFormat = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
    useGrouping: false,
  });
  const localizedFraction = [...fraction]
    .map((digit) => digitFormat.format(Number(digit)))
    .join('');
  return `${minusSign}${formattedInteger}${decimalSeparator}${localizedFraction}`;
}
