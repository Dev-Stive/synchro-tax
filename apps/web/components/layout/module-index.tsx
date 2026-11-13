import type { ReactNode } from 'react';

import { Link } from '@/i18n/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent } from '@workspace/ui/components/card';

export interface ModuleIndexLink {
  label: string;
  href: string;
}

export function ModuleIndex({
  title,
  links,
  actions,
}: {
  title: string;
  links: ModuleIndexLink[];
  actions?: ReactNode;
}) {
  return (
    <PageContainer size="wide">
      <PageHeader title={title} actions={actions} />
      <nav aria-label={title} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {links.map(({ label, href }) => (
          <Link key={href} href={href} className="rounded-xl focus-visible:outline-none">
            <Card className="hover:border-primary/50 h-full transition-colors">
              <CardContent className="p-5">
                <h2 className="font-semibold">{label}</h2>
              </CardContent>
            </Card>
          </Link>
        ))}
      </nav>
    </PageContainer>
  );
}
