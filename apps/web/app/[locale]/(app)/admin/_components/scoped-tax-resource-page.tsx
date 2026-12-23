import { notFound, redirect } from 'next/navigation';

import TaxObligationTypesPage from '../tax/obligation-types/page';
import TaxRegimesPage from '../tax/regimes/page';
import TaxRuleSetsPage from '../tax/rule-sets/page';
import TaxRuleTestCasesPage from '../tax/rule-test-cases/page';
import TaxRulesPage from '../tax/rules/page';
import TaxCalculatorsPage from '../tax/calculators/page';
import { CnpsSectorRiskGroupsPage } from '@/features/tax/cnps-sector-risk-groups/page';
import { TaxScopeLanding } from '@/features/tax/scope/landing';
import { TaxRuleTestCasesList } from '@/features/tax/rule-test-cases/list';
import { RuleTestCasesRouteLayout } from '@/features/tax/rule-test-cases/route-layout';
import { adminPaths, overlayPath } from '@/lib/constants/routes';

const TAX_RESOURCE_PAGES = {
  rules: TaxRulesPage,
  regimes: TaxRegimesPage,
  'rule-sets': TaxRuleSetsPage,
  'obligation-types': TaxObligationTypesPage,
  'rule-test-cases': TaxRuleTestCasesPage,
  calculators: TaxCalculatorsPage,
} as const;

/**
 * Renders the shared tax workspace under a country path and resolves details
 * to the common resource overlay.
 *
 * @param props Locale, country code, and optional resource path.
 * @returns A tax landing page, resource page, or overlay redirect.
 */
export async function ScopedTaxResourcePage({
  params,
}: {
  params: Promise<{ locale: string; countryCode: string; resource?: string[] }>;
}) {
  const { locale, countryCode, resource = [] } = await params;
  if (!/^[A-Za-z]{2}$/.test(countryCode)) notFound();
  if (resource.length === 0) return <TaxScopeLanding />;

  const [resourceName, id, ...extraSegments] = resource;
  if (!resourceName) notFound();
  if (
    resourceName === 'rules' &&
    id &&
    extraSegments.length === 1 &&
    extraSegments[0] === 'test-cases'
  ) {
    return (
      <RuleTestCasesRouteLayout countryCode={countryCode}>
        <TaxRuleTestCasesList ruleId={id} showBackLink={false} />
      </RuleTestCasesRouteLayout>
    );
  }
  if (resourceName === 'cnps-sector-risk-groups') {
    if (id || extraSegments.length > 0) notFound();
    return <CnpsSectorRiskGroupsPage />;
  }
  if (extraSegments.length > 0) notFound();

  const ResourcePage = Object.entries(TAX_RESOURCE_PAGES).find(
    ([name]) => name === resourceName,
  )?.[1];
  if (!ResourcePage) notFound();
  if (!id) return <ResourcePage />;

  const path = `${adminPaths.taxCountry(countryCode)}/${resourceName}`;
  redirect(`/${locale}${overlayPath(path, { mode: 'view', id })}`);
}
