import type { ReactNode } from 'react';
import { RuleTestCasesRouteLayout } from '@/features/tax/rule-test-cases/route-layout';

/** Provides rule-list navigation for the nested test-case route. */
export default function RuleTestCasesLayout({ children }: { children: ReactNode }) {
  return <RuleTestCasesRouteLayout>{children}</RuleTestCasesRouteLayout>;
}
