import { FileText } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireOrganization } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { PERMISSION } from '@/lib/constants/permissions';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';
import type { DocumentRecord } from '@/features/documents/documents/api';

export default async function DocumentsListPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const { session } = await requireOrganization(organizationId, locale);
  const canUpload = hasPermission(
    new Set(session.organizationPermissions[organizationId] ?? []),
    PERMISSION.DOCUMENTS_WRITE,
  );
  const t = await getTranslations('navigation.sidebar');
  const documents = await serverHttp.get<DocumentRecord[]>(
    `/v1/organizations/${organizationId}/documents`,
    {
      locale: locale as Locale,
      query: { limit: '100' },
    },
  );

  return (
    <PageContainer size="wide">
      <PageHeader
        eyebrow={t('account')}
        title="Documents"
        description="Consultez les fichiers déposés dans votre organisation et leur état d’analyse."
        actions={
          canUpload ? (
            <Link
              className="bg-primary text-primary-foreground rounded-md px-4 py-2.5 text-sm"
              href={`/o/${organizationId}/documents/documents/new`}
            >
              Ajouter un document
            </Link>
          ) : undefined
        }
      />
      {documents.length === 0 ? (
        <div className="grid min-h-52 place-items-center rounded-xl border border-dashed p-8 text-center">
          <div>
            <FileText className="text-muted-foreground mx-auto size-8" aria-hidden="true" />
            <h2 className="mt-3 font-medium">Aucun document</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Les fichiers déposés apparaîtront ici après leur envoi.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((document) => (
            <Link
              key={document.id}
              className="bg-card hover:border-primary/50 flex flex-wrap items-center gap-4 rounded-xl border p-5 transition-colors"
              href={`/o/${organizationId}/documents/documents/${document.id}`}
            >
              <span className="bg-muted text-muted-foreground grid size-10 place-items-center rounded-lg">
                <FileText className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-medium">{document.name}</h2>
                <p className="text-muted-foreground mt-1 text-xs">
                  {document.kind} · {document.mimeType} · {formatBytes(document.size)}
                </p>
              </div>
              <span
                className={
                  document.scanStatus === 'clean'
                    ? 'text-sm text-emerald-700 dark:text-emerald-400'
                    : document.scanStatus === 'infected' || document.scanStatus === 'failed'
                      ? 'text-destructive text-sm'
                      : 'text-muted-foreground text-sm'
                }
              >
                {scanLabel(document.scanStatus)}
              </span>
              <time className="text-muted-foreground text-xs" dateTime={document.createdAt}>
                {new Date(document.createdAt).toLocaleDateString(locale)}
              </time>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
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
