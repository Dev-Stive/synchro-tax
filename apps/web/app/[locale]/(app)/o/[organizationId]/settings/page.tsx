import type { OrganizationResponse } from '@workspace/contracts';
import { notFound } from 'next/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { isNotFound } from '@/lib/api/errors';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';

export default async function OrganizationSettingsPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();

  let organization: OrganizationResponse;
  try {
    organization = await serverHttp.get<OrganizationResponse>(
      `/v1/organizations/${organizationId}`,
      {
        locale: locale as Locale,
      },
    );
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }

  return (
    <PageContainer size="wide">
      <PageHeader
        eyebrow="Organisation"
        title="Paramètres de l’organisation"
        description="Profil fiscal et informations enregistrées par l’API."
      />
      <section className="bg-card rounded-xl border p-5">
        <h2 className="font-semibold">Profil de l’organisation</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Dénomination légale" value={organization.legalName} />
          <Field label="Nom commercial" value={organization.tradeName ?? 'Non renseigné'} />
          <Field
            label="Forme"
            value={organization.kind === 'individual' ? 'Personne physique' : 'Personne morale'}
          />
          <Field label="Pays" value={organization.countryCode} />
          <Field label="Secteur" value={organization.sector ?? 'Non renseigné'} />
          <Field label="Région" value={organization.region ?? 'Non renseignée'} />
          <Field label="Ville" value={organization.city ?? 'Non renseignée'} />
          <Field label="Adresse" value={organization.address ?? 'Non renseignée'} />
          <Field label="Devise de référence" value={organization.baseCurrency} />
          <Field label="Statut de vérification" value={organization.verificationStatus} />
          <Field label="Début de l’exercice" value={`Mois ${organization.fiscalYearStartMonth}`} />
          <Field
            label="Validation des déclarations"
            value={
              organization.requireDeclarationReview
                ? 'Double validation requise'
                : 'Validation simple'
            }
          />
        </dl>
      </section>
    </PageContainer>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{value}</dd>
    </div>
  );
}
