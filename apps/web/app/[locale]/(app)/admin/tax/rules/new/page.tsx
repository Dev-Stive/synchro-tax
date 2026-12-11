import { ReadOnlyWriteUnavailable } from '@/features/admin/read-only-records';

export default async function NewTaxRulePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <ReadOnlyWriteUnavailable
      title="Créer une règle fiscale"
      listPath={`/${locale}/admin/tax/rules`}
    />
  );
}
