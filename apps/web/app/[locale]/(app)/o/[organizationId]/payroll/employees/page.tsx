import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';
import Link from 'next/link';

type Employee = {
  id: string;
  employee_number: string;
  full_name: string;
  position_title: string | null;
  hire_date: string;
  end_date: string | null;
};

export default async function EmployeesPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  await requireSession(locale);
  const employees = await serverHttp.get<Employee[]>(
    `/v1/organizations/${organizationId}/payroll/employees`,
    { locale: locale as Locale, query: { limit: 200 } },
  );
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Gestion du personnel"
        title="Salariés"
        description="Registre du personnel de l’organisation."
      />
      {employees.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center">
          Aucun salarié enregistré.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3">Matricule</th>
                <th className="p-3">Nom complet</th>
                <th className="p-3">Fonction</th>
                <th className="p-3">Date d’embauche</th>
                <th className="p-3">Statut</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.id} className="border-t">
                  <td className="p-3">
                    <Link
                      className="text-primary hover:underline"
                      href={`/${locale}/o/${organizationId}/payroll/employees/${employee.id}`}
                    >
                      {employee.employee_number}
                    </Link>
                  </td>
                  <td className="p-3 font-medium">{employee.full_name}</td>
                  <td className="p-3">{employee.position_title ?? '—'}</td>
                  <td className="p-3">{employee.hire_date}</td>
                  <td className="p-3">
                    {employee.end_date ? `Fin ${employee.end_date}` : 'En poste'}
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
