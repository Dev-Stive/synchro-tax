import {
  ArrowLeft,
  ArrowUpRight,
  FileCheck2,
  FileText,
  Search,
  ShieldCheck,
  ShieldEllipsis,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  demoDocuments,
  demoDocumentKinds,
  formatDocumentSize,
  type DemoDocument,
} from '@/features/documents/demo-data';
import { orgPaths } from '@/lib/constants/routes';

type Query = { q?: string | string[]; kind?: string | string[]; scan?: string | string[] };

export function DemoDocumentsPage({
  organizationId,
  query,
}: {
  organizationId: string;
  query: Query;
}) {
  const paths = orgPaths(organizationId);
  const q = first(query.q).trim().toLowerCase();
  const kind = first(query.kind);
  const scan = first(query.scan);
  const filtered = demoDocuments.filter((document) => {
    const matchesSearch =
      !q ||
      `${document.filename} ${document.target.label} ${document.target.detail}`
        .toLowerCase()
        .includes(q);
    return (
      matchesSearch && (!kind || document.kind === kind) && (!scan || document.scanStatus === scan)
    );
  });
  const cleanCount = demoDocuments.filter((document) => document.scanStatus === 'clean').length;
  const pendingCount = demoDocuments.filter((document) => document.scanStatus === 'pending').length;
  const linkedCount = demoDocuments.filter((document) => document.target.type !== 'profile').length;

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.dashboard}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Tableau de bord
        </Link>
        <span>/</span>
        <span>Documents</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">PIÈCES JUSTIFICATIVES</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Documents</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Retrouvez vos justificatifs et ouvrez directement la facture, la déclaration ou
            l’écriture associée.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`${paths.documents}/document-links`}
            className="border-border bg-card hover:bg-accent inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium"
          >
            Rattachements <ArrowUpRight className="size-4" />
          </Link>
          <Link
            href={`${paths.documents}/document-timestamps`}
            className="border-border bg-card hover:bg-accent inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium"
          >
            Horodatages <ArrowUpRight className="size-4" />
          </Link>
          <span className="border-border bg-card text-muted-foreground rounded-lg border px-3 py-2 text-sm">
            {demoDocuments.length} fichiers · démonstration
          </span>
        </div>
      </header>

      <section aria-label="Resume des documents" className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={FileText}
          label="Pieces conservees"
          value={String(demoDocuments.length)}
          detail="Fichiers non supprimes"
        />
        <Stat
          icon={ShieldCheck}
          label="Analyse validee"
          value={String(cleanCount)}
          detail="Fichiers scannes sans menace"
          tone="green"
        />
        <Stat
          icon={ShieldEllipsis}
          label="En attente d analyse"
          value={String(pendingCount)}
          detail={`${linkedCount} pieces liees a une facture ou une ecriture`}
          tone={pendingCount ? 'amber' : 'green'}
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Toutes les pieces</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Les fichiers sont stockes de facon privee. Aucun lien de stockage n est expose.
            </p>
          </div>
          <span className="text-muted-foreground text-sm">
            {filtered.length} resultat{filtered.length > 1 ? 's' : ''}
          </span>
        </div>
        <form
          method="get"
          className="border-border bg-muted/20 grid gap-3 border-b p-4 sm:grid-cols-[minmax(220px,1fr)_200px_190px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Rechercher un fichier ou une piece liee</span>
            <Search className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              name="q"
              defaultValue={first(query.q)}
              placeholder="Nom, facture, ecriture..."
              className="border-input bg-background focus:ring-ring h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none focus:ring-2"
            />
          </label>
          <select
            name="kind"
            defaultValue={kind}
            aria-label="Filtrer par type"
            className="border-input bg-background h-10 rounded-lg border px-3 text-sm"
          >
            <option value="">Tous les types</option>
            {Object.entries(demoDocumentKinds).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            name="scan"
            defaultValue={scan}
            aria-label="Filtrer par analyse"
            className="border-input bg-background h-10 rounded-lg border px-3 text-sm"
          >
            <option value="">Tous les statuts</option>
            <option value="clean">Analyse validee</option>
            <option value="pending">En attente</option>
            <option value="failed">Echec de l analyse</option>
            <option value="infected">Menace detectee</option>
          </select>
          <button className="bg-primary text-primary-foreground h-10 rounded-lg px-4 text-sm font-medium hover:opacity-90">
            Filtrer
          </button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Fichier</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Piece associee</th>
                <th className="px-4 py-3 font-medium">Analyse</th>
                <th className="px-4 py-3 text-right font-medium">Taille</th>
                <th className="px-5 py-3 text-right font-medium">Ajoute le</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filtered.map((document) => (
                <DocumentRow key={document.id} document={document} paths={paths} />
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="px-5 py-14 text-center">
            <FileCheck2 className="text-muted-foreground mx-auto size-8" />
            <h3 className="mt-3 font-medium">Aucun document correspondant</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              Modifiez les filtres pour afficher d autres pieces.
            </p>
          </div>
        )}
        <div className="border-border text-muted-foreground flex items-center gap-2 border-t px-5 py-3 text-xs">
          <ShieldCheck className="size-4 shrink-0" /> Une piece supprimee ou infectee ne peut pas
          etre rattachee.
        </div>
      </section>
    </main>
  );
}

export function DemoDocumentDetail({
  organizationId,
  document,
}: {
  organizationId: string;
  document: DemoDocument;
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
  const targetType =
    document.target.type === 'invoice'
      ? 'Facture'
      : document.target.type === 'entry'
        ? 'Ecriture comptable'
        : document.target.type === 'declaration'
          ? 'Déclaration'
          : 'Profil de l organisation';
  const StatusIcon =
    document.scanStatus === 'clean'
      ? ShieldCheck
      : document.scanStatus === 'pending'
        ? ShieldEllipsis
        : TriangleAlert;
  const statusLabel =
    document.scanStatus === 'clean'
      ? 'Analyse validee'
      : document.scanStatus === 'pending'
        ? 'En attente d analyse'
        : document.scanStatus === 'infected'
          ? 'Menace detectee'
          : 'Analyse en echec';
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={`${paths.documents}/documents`}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Documents
        </Link>
        <span>/</span>
        <span>Detail du fichier</span>
      </div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="bg-primary/10 text-primary inline-flex size-12 shrink-0 items-center justify-center rounded-xl">
            <FileText className="size-6" />
          </span>
          <div>
            <p className="text-primary text-sm font-medium">{demoDocumentKinds[document.kind]}</p>
            <h1 className="mt-1 break-all text-2xl font-semibold tracking-tight">
              {document.filename}
            </h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Ajoute le{' '}
              {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(
                new Date(document.createdAt),
              )}{' '}
              par {document.uploadedBy}
            </p>
          </div>
        </div>
        <Link
          href={targetHref}
          className="border-border bg-card hover:bg-accent inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
        >
          Ouvrir {targetType.toLowerCase()} <ArrowUpRight className="size-4" />
        </Link>
      </header>
      {document.isDemonstration && (
        <p className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-4 text-sm text-amber-800 dark:text-amber-300">
          Pièce fictive de démonstration. Ce fichier ne constitue pas un justificatif officiel.
        </p>
      )}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <article className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
          <div className="border-border border-b px-5 py-4">
            <h2 className="font-semibold">Fichier et securite</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Metadonnees conservees pour le suivi de la piece.
            </p>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Meta label="Nom original" value={document.filename} />
            <Meta label="Type de fichier" value={document.mimeType} />
            <Meta label="Taille" value={formatDocumentSize(document.sizeBytes)} />
            <Meta label="Categorie" value={demoDocumentKinds[document.kind]} />
            <Meta
              label="Empreinte SHA-256"
              value={`${document.sha256.slice(0, 16)}...${document.sha256.slice(-8)}`}
              mono
            />
            <div>
              <p className="text-muted-foreground text-xs">Analyse antivirus</p>
              <p className="mt-1 inline-flex items-center gap-2 text-sm font-medium">
                <StatusIcon
                  className={`size-4 ${document.scanStatus === 'clean' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}
                />
                {statusLabel}
              </p>
            </div>
          </div>
          <div className="border-border text-muted-foreground border-t px-5 py-3 text-xs">
            La cle de stockage privee n est jamais affichee dans l interface.
          </div>
        </article>
        <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
          <p className="text-muted-foreground text-sm font-medium">Rattachement unique</p>
          <h2 className="mt-1 text-lg font-semibold">{targetType}</h2>
          <p className="mt-3 text-sm font-medium">{document.target.label}</p>
          <p className="text-muted-foreground mt-1 text-sm">{document.target.detail}</p>
          <Link
            href={targetHref}
            className="text-primary mt-5 inline-flex items-center gap-2 text-sm font-medium hover:underline"
          >
            Consulter la piece associee <ArrowUpRight className="size-4" />
          </Link>
          <p className="border-border text-muted-foreground mt-4 border-t pt-4 text-xs leading-relaxed">
            Selon le schema, une piece est reliee a une seule cible : facture, ecriture,
            declaration, paiement ou profil.
          </p>
        </article>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Donnees de demonstration · telechargement desactive sans backend
      </p>
    </main>
  );
}

function DocumentRow({
  document,
  paths,
}: {
  document: DemoDocument;
  paths: ReturnType<typeof orgPaths>;
}) {
  const href =
    document.target.type === 'invoice'
      ? paths.invoiceDetail(document.target.id)
      : document.target.type === 'entry'
        ? `${paths.accountingEntries}/${document.target.id}`
        : document.target.type === 'declaration'
          ? paths.declarationCaseDetail(document.target.id)
          : paths.settings;
  const StatusIcon =
    document.scanStatus === 'clean'
      ? ShieldCheck
      : document.scanStatus === 'pending'
        ? ShieldEllipsis
        : TriangleAlert;
  const status =
    document.scanStatus === 'clean'
      ? 'Valide'
      : document.scanStatus === 'pending'
        ? 'En attente'
        : document.scanStatus === 'infected'
          ? 'Menace'
          : 'Echec';
  return (
    <tr className="hover:bg-muted/25 group">
      <td className="px-5 py-3">
        <Link
          href={`${paths.documents}/documents/${document.id}`}
          className="flex items-center gap-3"
        >
          <span className="bg-muted text-muted-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-lg">
            <FileText className="size-4" />
          </span>
          <span>
            <span className="group-hover:text-primary block font-medium">{document.filename}</span>
            <span className="text-muted-foreground mt-0.5 block text-xs">{document.mimeType}</span>
          </span>
        </Link>
      </td>
      <td className="text-muted-foreground px-4 py-3">{demoDocumentKinds[document.kind]}</td>
      <td className="px-4 py-3">
        <Link href={href} className="hover:text-primary inline-flex items-center gap-1 font-medium">
          {document.target.label}
          <ArrowUpRight className="size-3.5" />
        </Link>
        <span className="text-muted-foreground mt-0.5 block max-w-64 truncate text-xs">
          {document.target.detail}
        </span>
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${document.scanStatus === 'clean' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}
        >
          <StatusIcon className="size-3.5" />
          {status}
        </span>
      </td>
      <td className="text-muted-foreground px-4 py-3 text-right tabular-nums">
        {formatDocumentSize(document.sizeBytes)}
      </td>
      <td className="text-muted-foreground px-5 py-3 text-right">
        {new Intl.DateTimeFormat('fr-FR', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(new Date(document.createdAt))}
      </td>
    </tr>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  detail,
  tone = 'neutral',
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  tone?: 'neutral' | 'green' | 'amber';
}) {
  const tones = {
    neutral: 'bg-muted text-muted-foreground',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  };
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span
          className={`inline-flex size-9 items-center justify-center rounded-lg ${tones[tone]}`}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-2 text-xs">{detail}</p>
    </article>
  );
}

function Meta({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className={`mt-1 break-all text-sm font-medium ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  );
}

function first(value?: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}
