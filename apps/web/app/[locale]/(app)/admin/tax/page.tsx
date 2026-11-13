import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminTaxPage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('tax')}
      links={[
        { label: t('taxRules'), href: adminPaths.taxRules },
        { label: t('taxRegimes'), href: adminPaths.taxRegimes },
        { label: t('taxRuleSets'), href: adminPaths.taxRuleSets },
        { label: t('taxObligationTypes'), href: adminPaths.taxObligationTypes },
        { label: t('taxRuleTestCases'), href: adminPaths.taxRuleTestCases },
      ]}
    />
  );
}
