import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminReferencePage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('reference')}
      links={[
        { label: t('countries'), href: adminPaths.referenceCountries },
        { label: t('currencies'), href: adminPaths.referenceCurrencies },
        { label: t('locales'), href: adminPaths.referenceLocales },
        { label: t('exchangeRates'), href: adminPaths.referenceExchangeRates },
        { label: t('identifierSchemes'), href: adminPaths.referenceIdentifierSchemes },
        { label: t('taxAuthorities'), href: adminPaths.referenceTaxAuthorities },
        { label: t('taxCentres'), href: adminPaths.referenceTaxCentres },
      ]}
    />
  );
}
