import { AdminRouteUnavailable } from '@/features/admin/read-only-records';

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;

  return (
    <AdminRouteUnavailable
      eyebrow="Facturation"
      title="Detail de la facture"
      backPath={`/${locale}/o/${organizationId}/invoicing/invoices`}
      message="Le detail des factures est indisponible : la route API ne recoit pas l'organisation ni son contexte de permission."
    />
  );
}
