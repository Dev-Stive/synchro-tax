import { notFound } from 'next/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { serverHttp } from '@/lib/api/server';
import { isNotFound } from '@/lib/api/errors';
import type { Locale } from '@/i18n/routing';

type Assignment = {
  id: string;
  regime_id: string;
  valid_during: string;
  source: string;
  assigned_by: string | null;
  created_at: string;
};

export default async function RegimeAssignmentDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  let assignment: Assignment;
  try {
    assignment = await serverHttp.get<Assignment>(
      `/v1/organizations/${organizationId}/tax/organization-regime-assignments/${id}`,
      { locale: locale as Locale },
    );
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Fiscalité · Régimes"
        title="Affectation de régime"
        description={`Enregistrement ${assignment.id}`}
      />
      <dl className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
        {[
          ['Identifiant du régime', assignment.regime_id],
          ['Période de validité', assignment.valid_during],
          ['Source', assignment.source],
          ['Attribué par', assignment.assigned_by ?? 'Non renseigné'],
          ['Créé le', new Date(assignment.created_at).toLocaleString(locale)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="mt-1 break-all font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </PageContainer>
  );
}
