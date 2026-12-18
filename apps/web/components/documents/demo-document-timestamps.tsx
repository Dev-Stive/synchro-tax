import {
  ArrowLeft,
  ArrowUpRight,
  Fingerprint,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldEllipsis,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { demoDocuments, formatDocumentSize } from '@/features/documents/demo-data';
import { orgPaths } from '@/lib/constants/routes';

const demoTimestamps = [
  {
    documentId: '60000000-0000-4000-8000-000000000001',
    authority: 'Autorité de démonstration',
    stampedAt: '2026-11-16T10:25:00+01:00',
    verifiedAt: '2026-11-16T10:26:00+01:00',
  },
  {
    documentId: '60000000-0000-4000-8000-000000000003',
    authority: 'Autorité de démonstration',
    stampedAt: '2026-11-15T16:12:00+01:00',
    verifiedAt: '2026-11-15T16:13:00+01:00',
  },
  {
    documentId: '60000000-0000-4000-8000-000000000008',
    authority: 'Autorité de démonstration',
    stampedAt: '2026-08-06T09:11:00+01:00',
    verifiedAt: null,
  },
];

type Query = { q?: string | string[]; verification?: string | string[] };

export function DemoDocumentTimestampsPage({
  organizationId,
  query,
}: {
  organizationId: string;
  query: Query;
}) {
  const paths = orgPaths(organizationId);
  const search = first(query.q).trim().toLocaleLowerCase('fr');
  const verification = first(query.verification);
  const records = demoTimestamps.flatMap((timestamp) => {
    const document = demoDocuments.find((item) => item.id === timestamp.documentId);
    return document ? [{ timestamp, document }] : [];
  });
  const filtered = records.filter(({ timestamp, document }) => {
    const text =
      `${document.filename} ${timestamp.authority} ${document.target.label}`.toLocaleLowerCase(
        'fr',
      );
    const matchesVerification =
      !verification ||
      (verification === 'verified' ? timestamp.verifiedAt !== null : timestamp.verifiedAt === null);
    return (!search || text.includes(search)) && matchesVerification;
  });
  const verifiedCount = demoTimestamps.filter((item) => item.verifiedAt !== null).length;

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
        <span>Horodatages</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">INTÉGRITÉ DES PIÈCES</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Horodatages</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm">
            Suivi des preuves temporelles associées aux documents et de leurs vérifications.
          </p>
        </div>
        <span className="border-border bg-card text-muted-foreground rounded-lg border px-3 py-2 text-sm">
          {demoTimestamps.length} exemples · simulation
        </span>
      </header>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Résumé des horodatages">
        <Metric
          icon={Fingerprint}
          label="Preuves simulées"
          value={String(demoTimestamps.length)}
          detail="Aucun jeton signé réel"
        />
        <Metric
          icon={ShieldCheck}
          label="Vérifications simulées"
          value={String(verifiedCount)}
          detail="Dates de démonstration"
          tone="green"
        />
        <Metric
          icon={ShieldEllipsis}
          label="À vérifier"
          value={String(demoTimestamps.length - verifiedCount)}
          detail="Pas de vérification dans l’exemple"
          tone="amber"
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Registre des horodatages</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Document, autorité, algorithme et dates
            </p>
          </div>
          <span className="text-muted-foreground text-sm">
            {filtered.length} résultat{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        <form
          method="get"
          className="border-border bg-muted/20 grid gap-3 border-b p-4 sm:grid-cols-[minmax(220px,1fr)_220px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Rechercher un document ou une autorité</span>
            <Search className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              name="q"
              defaultValue={first(query.q)}
              placeholder="Nom du document, autorité…"
              className="border-input bg-background focus:ring-ring h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none focus:ring-2"
            />
          </label>
          <select
            name="verification"
            defaultValue={verification}
            aria-label="Filtrer les vérifications"
            className="border-input bg-background h-10 rounded-lg border px-3 text-sm"
          >
            <option value="">Tous les états</option>
            <option value="verified">Vérification simulée</option>
            <option value="pending">Non vérifié</option>
          </select>
          <button className="bg-primary text-primary-foreground h-10 rounded-lg px-4 text-sm font-medium hover:opacity-90">
            Filtrer
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Document</th>
                <th className="px-4 py-3 font-medium">Autorité</th>
                <th className="px-4 py-3 font-medium">Empreinte</th>
                <th className="px-4 py-3 font-medium">Horodaté le</th>
                <th className="px-4 py-3 font-medium">Vérification</th>
                <th className="px-5 py-3 font-medium">État</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filtered.map(({ timestamp, document }) => {
                const stampedAt = formatDate(timestamp.stampedAt);
                return (
                  <tr
                    key={`${timestamp.documentId}-${timestamp.stampedAt}`}
                    className="hover:bg-muted/25"
                  >
                    <td className="px-5 py-3">
                      <Link
                        href={`${paths.documents}/documents/${document.id}`}
                        className="flex items-center gap-3"
                      >
                        <span className="bg-muted text-muted-foreground inline-flex size-9 items-center justify-center rounded-lg">
                          <Fingerprint className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block max-w-64 truncate font-medium">
                            {document.filename}
                            <ArrowUpRight className="ml-1 inline size-3.5" />
                          </span>
                          <span className="text-muted-foreground mt-0.5 block text-xs">
                            {formatDocumentSize(document.sizeBytes)} · {document.target.label}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {timestamp.authority}
                      <span className="text-muted-foreground mt-0.5 block text-xs">
                        Démonstration uniquement
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <code className="bg-muted rounded px-2 py-1 text-xs">
                        SHA-256 · {document.sha256.slice(0, 10)}…{document.sha256.slice(-6)}
                      </code>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{stampedAt}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {timestamp.verifiedAt ? (
                        formatDate(timestamp.verifiedAt)
                      ) : (
                        <span className="text-muted-foreground">Aucune</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${timestamp.verifiedAt ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}
                      >
                        {timestamp.verifiedAt ? (
                          <ShieldCheck className="size-3.5" />
                        ) : (
                          <ShieldEllipsis className="size-3.5" />
                        )}
                        {timestamp.verifiedAt ? 'Vérification simulée' : 'Non vérifié'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="px-5 py-14 text-center">
            <Fingerprint className="text-muted-foreground mx-auto size-8" />
            <h3 className="mt-3 font-medium">Aucun horodatage trouvé</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              Modifiez la recherche ou le filtre.
            </p>
          </div>
        )}
        <div className="border-border text-muted-foreground flex items-start gap-2 border-t px-5 py-3 text-xs leading-5">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <p>
            Cette interface n’émet ni ne vérifie de jeton cryptographique. Une preuve réelle exige
            un jeton signé par une autorité ; les dates et empreintes affichées ici sont des données
            fictives.
          </p>
        </div>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Démonstration · les preuves d’horodatage réelles sont immuables dans le schéma.
      </p>
    </main>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  detail,
  tone = 'neutral',
}: {
  icon: typeof Fingerprint;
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
      <div className="flex items-center justify-between gap-3">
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

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Douala',
  }).format(new Date(value));
}

function first(value?: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}
