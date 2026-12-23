import type { CnpsSectorRiskGroup } from './types';

/** Returns the translation-safe key for a CNPS accident-at-work rate. */
export function getCnpsRateTranslationKey(
  rate: CnpsSectorRiskGroup['atRate'],
): 'rate_0175' | 'rate_025' | 'rate_05' {
  switch (rate) {
    case '0.0175':
      return 'rate_0175';
    case '0.025':
      return 'rate_025';
    case '0.05':
      return 'rate_05';
  }
}
