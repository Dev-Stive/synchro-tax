import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';

async function assignRegime(formData: FormData) {
  'use server';
  const locale = String(formData.get('locale'));
  const organizationId = String(formData.get('organizationId'));
  const regimeId = String(formData.get('regimeId'));
  const validFrom = String(formData.get('validFrom'));
  const validThrough = String(formData.get('validThrough') ?? '') || null;
  await serverHttp.post(
    `/v1/organizations/${organizationId}/tax/organization-regime-assignments`,
    {
      regimeId,
      validFrom,
      ...(validThrough ? { validThrough } : {}),
    },
    { locale: locale as Locale },
  );
  redirect(`/${locale}/o/${organizationId}/tax/regime-assignments`);
}

export default async function NewRegimeAssignmentPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Fiscalité · Régimes"
        title="Affecter un régime"
        description="Enregistre une période d’application pour un régime existant."
      />
      <form action={assignRegime} className="max-w-xl space-y-5 rounded-xl border p-5">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="organizationId" value={organizationId} />
        <label className="block space-y-2 text-sm font-medium">
          Identifiant UUID du régime
          <input
            required
            name="regimeId"
            type="text"
            inputMode="text"
            pattern="[0-9a-fA-F-]{36}"
            className="bg-background w-full rounded-md border px-3 py-2 font-normal"
          />
        </label>
        <p className="text-muted-foreground -mt-3 text-sm">
          La liste des régimes de référence n’est pas exposée à ce rôle par une route organisation.
          Utilisez l’identifiant du régime fourni par votre administrateur.
        </p>
        <label className="block space-y-2 text-sm font-medium">
          Valide à partir du
          <input
            required
            name="validFrom"
            type="date"
            className="bg-background w-full rounded-md border px-3 py-2 font-normal"
          />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          Valide jusqu’au (facultatif)
          <input
            name="validThrough"
            type="date"
            className="bg-background w-full rounded-md border px-3 py-2 font-normal"
          />
        </label>
        <div className="flex gap-3">
          <button
            type="submit"
            className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium"
          >
            Enregistrer l’affectation
          </button>
          <Link
            className="rounded-md border px-4 py-2 text-sm"
            href={`/${locale}/o/${organizationId}/tax/regime-assignments`}
          >
            Annuler
          </Link>
        </div>
      </form>
    </PageContainer>
  );
}
