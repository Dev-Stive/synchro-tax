import type { JsonPreviewValue } from '@/components/common/json-value-preview';

/** Calculator codes seeded in the platform catalog. */
export const TAX_CALCULATOR_CODES = [
  'corporate_tax',
  'percentage_with_regime',
  'progressive_standard',
  'progressive_with_fixed',
  'simple_percentage',
  'social_contribution',
  'vat_standard',
] as const;
export const TAX_CALCULATOR_KINDS = [
  'progressive',
  'percentage',
  'composite',
  'threshold',
  'special',
] as const;

export type TaxCalculatorCode = (typeof TAX_CALCULATOR_CODES)[number];
export type TaxCalculatorObject = Record<string, JsonPreviewValue>;

export const TAX_CALCULATOR_NAME_KEYS = {
  corporate_tax: 'catalog.corporate_tax.name',
  percentage_with_regime: 'catalog.percentage_with_regime.name',
  progressive_standard: 'catalog.progressive_standard.name',
  progressive_with_fixed: 'catalog.progressive_with_fixed.name',
  simple_percentage: 'catalog.simple_percentage.name',
  social_contribution: 'catalog.social_contribution.name',
  vat_standard: 'catalog.vat_standard.name',
} as const satisfies Record<TaxCalculatorCode, `catalog.${TaxCalculatorCode}.name`>;

export const TAX_CALCULATOR_DESCRIPTION_KEYS = {
  corporate_tax: 'catalog.corporate_tax.description',
  percentage_with_regime: 'catalog.percentage_with_regime.description',
  progressive_standard: 'catalog.progressive_standard.description',
  progressive_with_fixed: 'catalog.progressive_with_fixed.description',
  simple_percentage: 'catalog.simple_percentage.description',
  social_contribution: 'catalog.social_contribution.description',
  vat_standard: 'catalog.vat_standard.description',
} as const satisfies Record<TaxCalculatorCode, `catalog.${TaxCalculatorCode}.description`>;

const CALCULATOR_FIELD_LABEL_KEYS = {
  standardRate: 'form.fields.standardRate',
  minimumAmount: 'form.fields.minimumAmount',
  minimumRate: 'form.fields.minimumRate',
  minimumBase: 'form.fields.minimumBase',
  atRate: 'form.fields.atRate',
  reducedRate: 'form.fields.reducedRate',
  reducedRateCondition: 'form.fields.reducedRateCondition',
  exemptionRules: 'form.fields.exemptionRules',
} as const;

type TaxCalculatorFieldLabelKey =
  (typeof CALCULATOR_FIELD_LABEL_KEYS)[keyof typeof CALCULATOR_FIELD_LABEL_KEYS];

function isTaxCalculatorField(field: string): field is keyof typeof CALCULATOR_FIELD_LABEL_KEYS {
  return Object.hasOwn(CALCULATOR_FIELD_LABEL_KEYS, field);
}

const CALCULATOR_FIELDS: Record<TaxCalculatorCode, readonly string[]> = {
  corporate_tax: [
    'standardRate',
    'minimumAmount',
    'minimumRate',
    'minimumBase',
    'reducedRate',
    'reducedRateCondition',
  ],
  percentage_with_regime: ['standardRate', 'reducedRate', 'reducedRateCondition'],
  progressive_standard: [],
  progressive_with_fixed: [],
  simple_percentage: [],
  social_contribution: ['atRate'],
  vat_standard: ['exemptionRules'],
};

/** Type guard for codes exposed by the database calculator catalog. */
export function isTaxCalculatorCode(value: string): value is TaxCalculatorCode {
  return TAX_CALCULATOR_CODES.some((code) => code === value);
}

/** Type guard for the catalog kind filter. */
export function isTaxCalculatorKind(value: string): value is (typeof TAX_CALCULATOR_KINDS)[number] {
  return TAX_CALCULATOR_KINDS.some((kind) => kind === value);
}

/** Builds the normalized search text shared by calculator cards and tables. */
export function buildTaxCalculatorSearchText(
  record: { code: string; name: string; description?: string | null; kind: string },
  localizedName: string,
  localizedKind: string,
): string {
  const aliases = record.code === 'social_contribution' ? ['CNPS', 'CNSS'] : [];
  return [
    record.code,
    record.name,
    localizedName,
    localizedKind,
    record.description ?? '',
    ...aliases,
  ]
    .join(' ')
    .toLocaleLowerCase();
}

/** Returns the optional parameters supported by a selected calculator. */
export function getTaxCalculatorFields(code: TaxCalculatorCode): readonly string[] {
  return CALCULATOR_FIELDS[code];
}

/** Returns the localized label key for a supported calculator field. */
export function getTaxCalculatorFieldLabelKey(field: string): TaxCalculatorFieldLabelKey {
  if (!isTaxCalculatorField(field)) {
    throw new Error(`Unsupported tax calculator field: ${field}`);
  }
  return CALCULATOR_FIELD_LABEL_KEYS[field];
}

/** Reads a JSON object field as a displayable scalar without unsafe casting. */
export function getTaxCalculatorScalar(
  value: TaxCalculatorObject,
  key: string,
): string | number | undefined {
  const field = value[key];
  return typeof field === 'string' || typeof field === 'number' ? field : undefined;
}
