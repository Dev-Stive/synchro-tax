'use client';

/**
 * Rendu partagé des formules fiscales sous forme d’aperçu JSON métier.
 *
 * @module features/tax/rules/formula-summary
 */
import { useTranslations } from 'next-intl';

import type { CountryResponse } from '@workspace/contracts';

import { toJsonPreviewValue } from '@/components/common/json-value-preview';
import { TaxJsonValuePreview } from '@/features/tax/tax-json-value-preview';

/** Props du rendu partagé d’une formule de règle fiscale. */
export interface TaxRuleFormulaSummaryProps {
  /** Formule déclarative complète renvoyée par l’API. */
  formula: Record<string, unknown>;
  /** Pays utilisés pour localiser les codes dans les valeurs JSON. */
  countries?: CountryResponse[];
  /** Devise de repli quand la formule ne définit pas de devise. */
  currencyCode?: string | null;
  /** Classes additionnelles du cadre d’aperçu. */
  className?: string;
}

/**
 * Affiche la formule entière avec les mêmes libellés, valeurs et défilement
 * que l’aperçu JSON de la fiche détaillée.
 *
 * @param props Formule, références de pays et devise de repli.
 * @returns Aperçu JSON métier partagé par les vues carte et détail.
 */
export function TaxRuleFormulaSummary({
  formula,
  countries = [],
  currencyCode,
  className,
}: TaxRuleFormulaSummaryProps) {
  const t = useTranslations('admin.tax.rules');
  const formulaCurrency = typeof formula.currency === 'string' ? formula.currency : currencyCode;

  return (
    <TaxJsonValuePreview
      label={t('table.formula')}
      value={toJsonPreviewValue(formula)}
      currencyCode={formulaCurrency}
      countries={countries}
      className={className}
    />
  );
}

TaxRuleFormulaSummary.displayName = 'TaxRuleFormulaSummary';
