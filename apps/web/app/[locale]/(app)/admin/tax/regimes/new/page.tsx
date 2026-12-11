import { ReadOnlyWriteUnavailable } from '@/features/admin/read-only-records';

export default async function NewTaxRegimePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <ReadOnlyWriteUnavailable
      title="Créer un régime fiscal"
      listPath={`/${locale}/admin/tax/regimes`}
    />
  );
}
