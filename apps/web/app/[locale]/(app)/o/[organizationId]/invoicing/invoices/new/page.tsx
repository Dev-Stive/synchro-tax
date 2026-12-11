import { AdminRouteUnavailable } from '@/features/admin/read-only-records';

export default async function NewInvoicePage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;

  return (
    <AdminRouteUnavailable
      eyebrow="Facturation"
      title="Creer une facture"
      backPath={`/${locale}/o/${organizationId}/invoicing/invoices`}
      message="La creation de factures est indisponible : le backend n'expose pas de route d'ecriture."
    />
  );
}
