import { TaxRuleTestCasesList } from '@/features/tax/rule-test-cases/list';

/** Lists persisted test cases for the rule identified by this route. */
export default async function RuleTestCasesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TaxRuleTestCasesList ruleId={id} showBackLink={false} />;
}
