import { ArrowLeft, FileText } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { DocumentDownloadButton } from '@/features/documents/document-download-button';
import type { DocumentRecord } from '@/features/documents/documents/api';
import { isNotFound } from '@/lib/api/errors';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  const t = await getTranslations('navigation.sidebar');
  let document: DocumentRecord;
  try {
    document = await serverHttp.get<DocumentRecord>(
      `/v1/organizations/${organizationId}/documents/${id}`,
      { locale: locale as Locale },
    );
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }

  return (
    <PageContainer size="narrow">
      <Link
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-2 text-sm"
        href={`/o/${organizationId}/documents/documents`}
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Retour aux documents
      </Link>
      <PageHeader
        eyebrow={t('account')}
        title={document.name}
        description={`${document.kind} · ${document.mimeType}`}
      />
      <section className="bg-card flex items-start gap-4 rounded-xl border p-5">
        <span className="bg-muted text-muted-foreground grid size-10 shrink-0 place-items-center rounded-lg">
          <FileText className="size-5" aria-hidden="true" />
        </span>
        <dl className="grid flex-1 gap-4 sm:grid-cols-2">
          <Field label="Taille" value={formatBytes(document.size)} />
          <Field label="État de l’analyse" value={scanLabel(document.scanStatus)} />
          <Field label="Type" value={document.kind} />
          <Field label="Format" value={document.mimeType} />
          <Field label="Déposé le" value={new Date(document.createdAt).toLocaleString(locale)} />
        </dl>
      </section>
      {document.scanStatus === 'clean' && (
        <div className="mt-5">
          <DocumentDownloadButton
            organizationId={organizationId}
            documentId={document.id}
            filename={document.name}
          />
        </div>
      )}
      {document.scanStatus !== 'clean' && (
        <p className="text-muted-foreground mt-4 rounded-lg border border-dashed p-4 text-sm">
          Le fichier sera accessible après validation de son analyse de sécurité.
        </p>
      )}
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

function scanLabel(status: DocumentRecord['scanStatus']) {
  return status === 'clean'
    ? 'Analyse terminée'
    : status === 'infected'
      ? 'Fichier refusé'
      : status === 'failed'
        ? 'Analyse en échec'
        : 'Analyse en cours';
}

function formatBytes(size: number) {
  if (size < 1024) return `${size} o`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} Ko`;
  return `${(size / (1024 * 1024)).toFixed(1)} Mo`;
}
