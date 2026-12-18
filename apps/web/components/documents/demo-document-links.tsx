import { ArrowLeft, ArrowUpRight, FileText, Link2, Search, ShieldAlert } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  demoDocuments,
  demoDocumentKinds,
  formatDocumentSize,
  type DemoDocument,
} from '@/features/documents/demo-data';
import { orgPaths } from '@/lib/constants/routes';

type TargetType = DemoDocument['target']['type'];
type Query = { q?: string | string[]; target?: string | string[] };

const targetLabels: Record<TargetType, string> = {
  invoice: 'Facture',
  entry: 'Écriture comptable',
  declaration: 'Déclaration',
  profile: 'Profil de l’organisation',
};

export function DemoDocumentLinksPage({
  organizationId,
  query,
}: {
  organizationId: string;
  query: Query;
}) {
  const paths = orgPaths(organizationId);
  const search = first(query.q).trim().toLocaleLowerCase('fr');
  const target = first(query.target);
  const linkedDocuments = demoDocuments.filter(
    (document) => document.target.type !== 'profile' || document.scanStatus !== 'infected',
  );
  const filtered = linkedDocuments.filter((document) => {
    const text =
      `${document.filename} ${document.target.label} ${document.target.detail} ${document.uploadedBy}`.toLocaleLowerCase(
        'fr',
      );
    return (!search || text.includes(search)) && (!target || document.target.type === target);
  });
  const targetCounts = Object.fromEntries(
    (Object.keys(targetLabels) as TargetType[]).map((type) => [
      type,
      linkedDocuments.filter((document) => document.target.type === type).length,
    ]),
  ) as Record<TargetType, number>;

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.documents}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Documents
        </Link>
        <span>/</span>
        <span>Rattachements</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">DOCUMENTS ET DOSSIERS</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Rattachements</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm">
            Chaque pièce est associée à une seule facture, écriture comptable, déclaration,
            tentative de paiement ou au profil de l’organisation.
          </p>
        </div>
        <span className="border-border bg-card text-muted-foreground rounded-lg border px-3 py-2 text-sm">
          {linkedDocuments.length} liens · démonstration
        </span>
      </header>

      <section
        aria-label="Répartition des rattachements"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {(Object.keys(targetLabels) as TargetType[]).map((type) => (
          <article
            key={type}
            className="border-border bg-card text-card-foreground rounded-xl border p-4 shadow-sm"
          >
            <p className="text-muted-foreground text-sm">{targetLabels[type]}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{targetCounts[type]}</p>
          </article>
        ))}
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Pièces rattachées</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Type de cible, pièce, auteur et date de liaison
            </p>
          </div>
          <span className="text-muted-foreground text-sm">
            {filtered.length} résultat{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        <form
          method="get"
          className="border-border bg-muted/20 grid gap-3 border-b p-4 sm:grid-cols-[minmax(220px,1fr)_240px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Rechercher une pièce ou une cible</span>
            <Search className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              name="q"
              defaultValue={first(query.q)}
              placeholder="Nom du fichier, dossier, membre…"
              className="border-input bg-background focus:ring-ring h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none focus:ring-2"
            />
          </label>
          <select
            name="target"
            defaultValue={target}
            aria-label="Filtrer par cible"
            className="border-input bg-background h-10 rounded-lg border px-3 text-sm"
          >
            <option value="">Toutes les cibles</option>
            {(Object.keys(targetLabels) as TargetType[]).map((type) => (
              <option key={type} value={type}>
                {targetLabels[type]}
              </option>
            ))}
          </select>
          <button className="bg-primary text-primary-foreground h-10 rounded-lg px-4 text-sm font-medium hover:opacity-90">
            Filtrer
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Pièce</th>
                <th className="px-4 py-3 font-medium">Cible associée</th>
                <th className="px-4 py-3 font-medium">Rattachement</th>
                <th className="px-4 py-3 font-medium">État du fichier</th>
                <th className="px-5 py-3 text-right font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filtered.map((document) => (
                <DocumentLinkRow
                  key={document.id}
                  document={document}
                  organizationId={organizationId}
                />
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="px-5 py-14 text-center">
            <Link2 className="text-muted-foreground mx-auto size-8" />
            <h3 className="mt-3 font-medium">Aucun rattachement correspondant</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              Modifiez les filtres pour afficher d’autres pièces.
            </p>
          </div>
        )}
        <div className="border-border text-muted-foreground flex items-start gap-2 border-t px-5 py-3 text-xs leading-5">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <p>
            Le schéma impose une cible unique par pièce. Une pièce supprimée ou signalée comme
            infectée ne peut pas être rattachée. Les fichiers de cette page sont fictifs.
          </p>
        </div>
      </section>
    </main>
  );
}

function DocumentLinkRow({
  document,
  organizationId,
}: {
  document: DemoDocument;
  organizationId: string;
}) {
  const paths = orgPaths(organizationId);
  const targetHref =
    document.target.type === 'invoice'
      ? paths.invoiceDetail(document.target.id)
      : document.target.type === 'entry'
        ? `${paths.accountingEntries}/${document.target.id}`
        : document.target.type === 'declaration'
          ? paths.declarationCaseDetail(document.target.id)
          : paths.settings;
  const linkedAt = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(document.createdAt));
  const scanLabel =
    document.scanStatus === 'clean'
      ? 'Analyse validée'
      : document.scanStatus === 'pending'
        ? 'Analyse en attente'
        : document.scanStatus === 'infected'
          ? 'Menace détectée'
          : 'Analyse en échec';
  const scanTone =
    document.scanStatus === 'clean'
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-amber-700 dark:text-amber-400';
  return (
    <tr className="hover:bg-muted/25">
      <td className="px-5 py-3">
        <Link
          href={`${paths.documents}/documents/${document.id}`}
          className="flex items-center gap-3"
        >
          <span className="bg-muted text-muted-foreground inline-flex size-9 items-center justify-center rounded-lg">
            <FileText className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="hover:text-primary block max-w-72 truncate font-medium">
              {document.filename}
            </span>
            <span className="text-muted-foreground mt-0.5 block text-xs">
              {demoDocumentKinds[document.kind]} · {formatDocumentSize(document.sizeBytes)}
            </span>
          </span>
        </Link>
      </td>
      <td className="px-4 py-3">
        <Link
          href={targetHref}
          className="hover:text-primary inline-flex items-center gap-1 font-medium"
        >
          {document.target.label}
          <ArrowUpRight className="size-3.5" />
        </Link>
        <span className="text-muted-foreground mt-0.5 block max-w-72 truncate text-xs">
          {document.target.detail}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className="block">{targetLabels[document.target.type]}</span>
        <span className="text-muted-foreground mt-0.5 block text-xs">
          Par {document.uploadedBy}
        </span>
      </td>
      <td className={`px-4 py-3 text-xs font-medium ${scanTone}`}>{scanLabel}</td>
      <td className="text-muted-foreground px-5 py-3 text-right">{linkedAt}</td>
    </tr>
  );
}

function first(value?: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}
