import type { Locale } from '@/i18n/routing';
import { CreateOrganizationFlow } from '@/features/organizations/flows/create-organization-flow';
import { requireSession } from '@/lib/auth/session';

export default async function NewDashboardOrganizationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireSession(locale as Locale);

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      <CreateOrganizationFlow />
    </div>
  );
}
