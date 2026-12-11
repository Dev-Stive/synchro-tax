import { AdminRouteUnavailable } from '@/features/admin/read-only-records';

export default async function InvoicesPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;

  return (
    <AdminRouteUnavailable
      eyebrow="Facturation"
      title="Factures"
      backPath={`/${locale}/o/${organizationId}/dashboard`}
      message="Aucune donnee de demonstration n'est affichee. La route API de lecture ne recoit pas l'organisation ni son contexte de permission."
    />
  );
}
