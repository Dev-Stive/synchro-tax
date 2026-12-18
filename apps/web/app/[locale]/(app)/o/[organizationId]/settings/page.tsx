export default async function OrganizationSettingsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;

  return (
    <div>
      <h1>Paramètres de l’organisation</h1>
    </div>
  );
}
