import Link from 'next/link';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireOrganization } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';

type Obligation = { id: string; status: string; due_date: string };
const sections = [
  ['Obligations', 'Consulter les obligations enregistrées.', 'obligations'],
  [
    'Calculs fiscaux',
    'Consulter les calculs déjà enregistrés. Aucun calcul n’est déclenché depuis le site.',
    'calculations',
  ],
  [
    'Lignes de calcul',
    'Consulter les lignes et montants retournés par le backend.',
    'tax-calculation-entries',
  ],
  [
    'Régimes fiscaux',
    'Consulter et, si autorisé, affecter un régime à l’organisation.',
    'regime-assignments',
  ],
] as const;

export default async function TaxPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const { organization } = await requireOrganization(organizationId, locale);
  const isIndividualTaxpayer = organization.organizationKind === 'individual';
  const obligations = await serverHttp.get<Obligation[]>(
    `/v1/organizations/${organizationId}/tax/organization-obligations`,
    { locale: locale as Locale, query: { limit: 200 } },
  );
  const open = obligations.filter((item) => item.status === 'open');
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow={isIndividualTaxpayer ? 'Espace fiscal personnel' : 'Espace fiscal entreprise'}
        title={
          isIndividualTaxpayer
            ? 'Ma situation fiscale personnelle'
            : 'Situation fiscale de l\u0027entreprise'
        }
        description={
          isIndividualTaxpayer
            ? 'Obligations et calculs rattach\u00E9s \u00E0 votre dossier de personne physique.'
            : 'Obligations et calculs rattach\u00E9s au dossier fiscal de l\u0027entreprise.'
        }
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <article className="bg-card rounded-xl border p-5">
          <p className="text-muted-foreground text-sm">Obligations chargées</p>
          <p className="mt-2 text-3xl font-semibold">{obligations.length}</p>
        </article>
        <article className="bg-card rounded-xl border p-5">
          <p className="text-muted-foreground text-sm">Au statut « open »</p>
          <p className="mt-2 text-3xl font-semibold">{open.length}</p>
        </article>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {sections.map(([title, description, path]) => (
          <Link
            key={path}
            className="hover:bg-muted/50 rounded-xl border p-5 transition-colors"
            href={`/${locale}/o/${organizationId}/tax/${path}`}
          >
            <h2 className="font-semibold">{title}</h2>
            <p className="text-muted-foreground mt-2 text-sm">{description}</p>
            <span className="text-primary mt-4 inline-block text-sm">Ouvrir →</span>
          </Link>
        ))}
      </div>
    </PageContainer>
  );
}
