import { DemoFiscalProfile } from '@/components/organizations/demo-fiscal-profile';
import { isMockAuthEnabled, MOCK_ORGANIZATION_ID } from '@/lib/auth/mock-auth';

export default async function OrganizationSettingsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;

  if (isMockAuthEnabled() && organizationId === MOCK_ORGANIZATION_ID) {
    return <DemoFiscalProfile organizationId={organizationId} />;
  }

  return (
    <div>
      <h1>Paramètres de l’organisation</h1>
    </div>
  );
}
