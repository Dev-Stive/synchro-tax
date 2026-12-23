import { IntegrationResourceByKey } from '@/features/integrations/resource-page';

export default async function ProviderPlansPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <IntegrationResourceByKey resource="integrationPlans" scope="platform" identifier={id} />;
}
