import Link from 'next/link';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireOrganization } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import { PERMISSION } from '@/lib/constants/permissions';
import type { Locale } from '@/i18n/routing';

type Assignment = {
  id: string;
  regime_id: string;
  valid_during: string;
  source: string;
  assigned_by: string | null;
  created_at: string;
};

export default async function RegimeAssignmentsPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const { session } = await requireOrganization(organizationId, locale);
  const assignments = await serverHttp.get<Assignment[]>(
    `/v1/organizations/${organizationId}/tax/organization-regime-assignments`,
    { locale: locale as Locale, query: { limit: 200 } },
  );
  const canAssign =
    session.organizationPermissions[organizationId]?.includes(PERMISSION.TAX_CALCULATE) ?? false;

  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Fiscalité"
        title="Régimes fiscaux"
        description="Affectations de régime enregistrées pour cette organisation."
      />
      {canAssign && (
        <Link
          className="hover:bg-muted mb-5 inline-flex rounded-md border px-4 py-2 text-sm font-medium"
          href={`/${locale}/o/${organizationId}/tax/regime-assignments/new`}
        >
          Affecter un régime
        </Link>
      )}
      {assignments.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center">
          Aucune affectation enregistrée.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3">Régime</th>
                <th className="p-3">Période de validité</th>
                <th className="p-3">Source</th>
                <th className="p-3">Créée le</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((assignment) => (
                <tr key={assignment.id} className="border-t">
                  <td className="p-3">
                    <Link
                      className="text-primary hover:underline"
                      href={`/${locale}/o/${organizationId}/tax/regime-assignments/${assignment.id}`}
                    >
                      {assignment.regime_id}
                    </Link>
                  </td>
                  <td className="p-3">{assignment.valid_during}</td>
                  <td className="p-3">{assignment.source}</td>
                  <td className="p-3">
                    {new Date(assignment.created_at).toLocaleDateString(locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
