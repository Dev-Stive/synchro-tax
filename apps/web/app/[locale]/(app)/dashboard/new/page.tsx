import type { Locale } from '@/i18n/routing';
import { CreateOrganizationFlow } from '@/features/organizations/flows/create-organization-flow';
import { requireSession } from '@/lib/auth/session';

export default async function NewOrganizationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireSession(locale as Locale);

  return (
    <div className="h-full min-h-0 w-full p-1 sm:p-2">
      <CreateOrganizationFlow />
    </div>
  );
}
