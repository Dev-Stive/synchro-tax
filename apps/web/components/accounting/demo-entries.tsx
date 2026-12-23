import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  FileCheck2,
  FileText,
  Receipt,
  Search,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { orgPaths } from '@/lib/constants/routes';

type DemoAccountingEntry = {
  id: string;
  number: string;
  date: string;
  kind: 'income' | 'expense';
  description: string;
  party: string | null;
  category: string;
  amount: number;
  status: 'validated' | 'draft' | 'corrected' | 'cancelled';
  hasSupportingDocument: boolean;
  paymentMethod: 'cash' | 'bank_transfer' | 'mobile_money' | 'other';
  financialAccount: string;
  correction: string | null;
  documents: {
    id: string;
    filename: string;
    kind: 'receipt' | 'invoice_pdf' | 'supporting_document';
    size: string;
    uploadedAt: string;
  }[];
};

const demoAccountingEntries: DemoAccountingEntry[] = [];
const formatAccountingMoney = (amount: number) => `${amount} FCFA`;

export function DemoAccountingEntriesPage({
  organizationId,
  search = '',
  kind = 'all',
  document = 'all',
  status = 'all',
}: {
  organizationId: string;
  search?: string;
  kind?: string;
  document?: string;
  status?: string;
}) {
  const paths = orgPaths(organizationId);
  const query = search.trim().toLocaleLowerCase('fr');
  const filtered = demoAccountingEntries.filter((entry) => {
    const matchesSearch =
      !query ||
      `${entry.number} ${entry.description} ${entry.party ?? ''} ${entry.category}`
        .toLocaleLowerCase('fr')
        .includes(query);
    const matchesKind = kind === 'all' || entry.kind === kind;
    const matchesDocument =
      document === 'all' ||
      (document === 'missing' ? !entry.hasSupportingDocument : entry.hasSupportingDocument);
    const matchesStatus = status === 'all' || entry.status === status;
    return matchesSearch && matchesKind && matchesDocument && matchesStatus;
  });
  const validated = demoAccountingEntries.filter((entry) => entry.status === 'validated');
  const income = validated
    .filter((entry) => entry.kind === 'income')
    .reduce((sum, entry) => sum + entry.amount, 0);
  const expense = validated
    .filter((entry) => entry.kind === 'expense')
    .reduce((sum, entry) => sum + entry.amount, 0);
  const missing = validated.filter((entry) => !entry.hasSupportingDocument).length;
  const monthEntries = demoAccountingEntries.filter((entry) =>
    entry.date.startsWith('2026-11'),
  ).length;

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
        <span>Recettes et dépenses</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">COMPTABILITÉ DE TRÉSORERIE</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Recettes et dépenses
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Consultez vos opérations, tiers, catégories et pièces justificatives.
          </p>
        </div>
        <Link
          href={paths.documents}
          className="border-border bg-card hover:bg-accent inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium"
        >
          <FileText className="size-4" /> Centre de documents
        </Link>
      </header>

      <section
        aria-label="Résumé des opérations"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Summary
          label="Recettes validées"
          value={formatAccountingMoney(income)}
          detail="Total affiché pour la période démo"
          icon={ArrowDownLeft}
          tone="green"
        />
        <Summary
          label="Dépenses validées"
          value={formatAccountingMoney(expense)}
          detail="Total affiché pour la période démo"
          icon={ArrowUpRight}
          tone="blue"
        />
        <Summary
          label="Justificatifs manquants"
          value={String(missing)}
          detail="Écritures validées à compléter"
          icon={CircleAlert}
          tone="red"
        />
        <Summary
          label="Opérations du mois"
          value={String(monthEntries)}
          detail="Recettes et dépenses confondues"
          icon={CalendarDays}
        />
      </section>

      {missing > 0 && (
        <section className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400">
            <CircleAlert className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {missing} opérations validées sans justificatif lié
            </p>
            <p className="text-muted-foreground mt-0.5 text-sm">
              Ajoutez ou rattachez une pièce pour compléter leur dossier comptable.
            </p>
          </div>
          <Link
            href={`${paths.accountingEntries}?document=missing`}
            className="text-primary inline-flex items-center gap-1 text-sm font-medium hover:underline"
          >
            Voir les opérations <ArrowRight className="size-4" />
          </Link>
        </section>
      )}

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Toutes les opérations</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Les écritures validées sont figées ; les corrections sont tracées séparément.
            </p>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {filtered.length} opération{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        <form
          method="get"
          className="border-border bg-muted/25 grid gap-3 border-b p-4 sm:grid-cols-[minmax(220px,1fr)_150px_190px_170px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Rechercher une opération</span>
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              name="search"
              defaultValue={search}
              placeholder="N° écriture, description, tiers"
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none"
            />
          </label>
          <label>
            <span className="sr-only">Type d’opération</span>
            <select
              name="kind"
              defaultValue={kind}
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none"
            >
              <option value="all">Recettes et dépenses</option>
              <option value="income">Recettes</option>
              <option value="expense">Dépenses</option>
            </select>
          </label>
          <label>
            <span className="sr-only">État du justificatif</span>
            <select
              name="document"
              defaultValue={document}
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none"
            >
              <option value="all">Tous les justificatifs</option>
              <option value="missing">Manquant</option>
              <option value="attached">Pièce jointe</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Statut de l’écriture</span>
            <select
              name="status"
              defaultValue={status}
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none"
            >
              <option value="all">Tous les statuts</option>
              <option value="validated">Validée</option>
              <option value="draft">Brouillon</option>
              <option value="corrected">Corrigée</option>
              <option value="cancelled">Annulée</option>
            </select>
          </label>
          <button className="border-border bg-background hover:bg-accent h-10 rounded-lg border px-4 text-sm font-medium">
            Filtrer
          </button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Opération</th>
                <th className="px-4 py-3 font-medium">Catégorie · tiers</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 text-right font-medium">Montant</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-5 py-3 font-medium">Justificatif</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filtered.map((entry) => (
                <EntryRow key={entry.id} entry={entry} organizationId={organizationId} />
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-muted-foreground px-5 py-12 text-center text-sm">
                    Aucune opération ne correspond à ces filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-border text-muted-foreground border-t px-5 py-3 text-xs">
          L’indicateur de pièce manquante provient de la liaison entre l’écriture et les documents,
          comme dans v_accounting_entries_overview.
        </div>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Données de démonstration · opérations, tiers et justificatifs fictifs
      </p>
    </main>
  );
}

function EntryRow({
  entry,
  organizationId,
}: {
  entry: DemoAccountingEntry;
  organizationId: string;
}) {
  const paths = orgPaths(organizationId);
  const isIncome = entry.kind === 'income';
  return (
    <tr className="hover:bg-muted/25 transition-colors">
      <td className="px-5 py-4">
        <Link
          href={`${paths.accountingEntries}/${entry.id}`}
          className="text-primary font-semibold hover:underline"
        >
          {entry.number}
        </Link>
        <span className="text-muted-foreground mt-1 block max-w-xs truncate text-xs">
          {entry.description}
        </span>
      </td>
      <td className="px-4 py-4">
        <span className="font-medium">{entry.category}</span>
        <span className="text-muted-foreground mt-1 block text-xs">
          {entry.party ?? 'Aucun tiers associé'}
        </span>
      </td>
      <td className="text-muted-foreground px-4 py-4 tabular-nums">{formatDate(entry.date)}</td>
      <td
        className={`px-4 py-4 text-right font-semibold tabular-nums ${isIncome ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'}`}
      >
        <span className="mr-1">{isIncome ? '+' : '−'}</span>
        {formatAccountingMoney(entry.amount)}
      </td>
      <td className="px-4 py-4">
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-medium ${entry.status === 'validated' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}
        >
          {entry.status === 'validated'
            ? 'Validée'
            : entry.status === 'draft'
              ? 'Brouillon'
              : entry.status === 'corrected'
                ? 'Corrigée'
                : 'Annulée'}
        </span>
      </td>
      <td className="px-5 py-4">
        {entry.hasSupportingDocument ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <FileCheck2 className="size-4" /> {entry.documents.length} pièce
            {entry.documents.length > 1 ? 's' : ''}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            <CircleAlert className="size-4" /> Manquant
          </span>
        )}
      </td>
    </tr>
  );
}

export function DemoAccountingEntryDetail({
  entry,
  organizationId,
}: {
  entry: DemoAccountingEntry;
  organizationId: string;
}) {
  const paths = orgPaths(organizationId);
  const income = entry.kind === 'income';
  const Icon = income ? ArrowDownLeft : ArrowUpRight;
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.accountingEntries}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Recettes et dépenses
        </Link>
        <span>/</span>
        <span>{entry.number}</span>
      </div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">DÉTAIL DE L’ÉCRITURE</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{entry.number}</h1>
          <p className="text-muted-foreground mt-2 text-sm">{entry.description}</p>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ${income ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-blue-500/10 text-blue-700 dark:text-blue-400'}`}
        >
          <Icon className="size-4" />
          {income ? 'Recette' : 'Dépense'}
        </span>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        <Metric
          label="Montant"
          value={`${income ? '+' : '−'}${formatAccountingMoney(entry.amount)}`}
        />
        <Metric label="Date de l’opération" value={formatDate(entry.date)} />
        <Metric
          label="Statut comptable"
          value={
            entry.status === 'validated'
              ? 'Validée'
              : entry.status === 'draft'
                ? 'Brouillon'
                : entry.status === 'corrected'
                  ? 'Corrigée'
                  : 'Annulée'
          }
        />
      </section>
      <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
        <div className="border-border border-b px-5 py-4">
          <h2 className="font-semibold">Informations de l’opération</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Catégorie, tiers et moyens de règlement.
          </p>
        </div>
        <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
          <Field label="Description" value={entry.description} />
          <Field label="Catégorie" value={entry.category} />
          <Field label="Tiers" value={entry.party ?? 'Non renseigné'} />
          <Field label="Mode de paiement" value={paymentLabel(entry.paymentMethod)} />
          <Field label="Compte de trésorerie" value={entry.financialAccount} />
          <Field label="Devise" value="Franc CFA d’Afrique centrale (XAF)" />
        </div>
      </section>
      {entry.correction && (
        <section className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-5">
          <h2 className="font-semibold">Correction comptable</h2>
          <p className="text-muted-foreground mt-1 text-sm">{entry.correction}</p>
        </section>
      )}
      <section
        className={`bg-card text-card-foreground rounded-xl border shadow-sm ${entry.hasSupportingDocument ? 'border-border' : 'border-amber-500/30'}`}
      >
        <div className="border-border flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Receipt className="text-primary size-4" />
              <h2 className="font-semibold">Justificatifs</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Documents rattachés à cette écriture.
            </p>
          </div>
          {entry.hasSupportingDocument ? (
            <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Pièce présente
            </span>
          ) : (
            <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              Justificatif manquant
            </span>
          )}
        </div>
        {entry.documents.length > 0 ? (
          <div className="divide-border divide-y px-5">
            {entry.documents.map((document) => (
              <div key={document.id} className="flex items-center gap-3 py-4">
                <span className="bg-primary/8 text-primary inline-flex size-9 items-center justify-center rounded-lg">
                  <FileText className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{document.filename}</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {documentType(document.kind)} · {document.size} · Ajouté le{' '}
                    {document.uploadedAt}
                  </p>
                </div>
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-start gap-3 p-5">
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-medium">Aucune pièce n’est liée à cette opération</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Le justificatif est absent du dossier de démonstration.
              </p>
            </div>
          </div>
        )}
      </section>
      <section className="border-border bg-muted/30 text-muted-foreground rounded-xl border p-4 text-sm">
        <div className="flex items-start gap-2">
          <Building2 className="mt-0.5 size-4 shrink-0" />
          <p>
            Une écriture validée est immuable. Toute correction doit créer une écriture corrective
            liée à l’originale avec son motif.
          </p>
        </div>
        <p className="mt-2 text-xs">Aucun document réel n’est stocké par cet aperçu.</p>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Donnée de démonstration · aucun mouvement financier réel
      </p>
    </main>
  );
}

function Summary({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: 'neutral' | 'green' | 'blue' | 'red';
}) {
  const colors = {
    neutral: 'bg-muted text-muted-foreground',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    red: 'bg-red-500/10 text-red-700 dark:text-red-400',
  };
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span
          className={`inline-flex size-9 items-center justify-center rounded-lg ${colors[tone]}`}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-2 text-xs">{detail}</p>
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="mt-2 font-semibold tabular-nums">{value}</p>
    </article>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs font-medium">{label}</p>
      <p className="mt-1.5 text-sm font-medium">{value}</p>
    </div>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Douala',
  }).format(new Date(`${value}T12:00:00`));
}

function paymentLabel(method: DemoAccountingEntry['paymentMethod']): string {
  return {
    cash: 'Espèces',
    bank_transfer: 'Virement bancaire',
    mobile_money: 'Mobile Money',
    other: 'Autre',
  }[method];
}

function documentType(kind: DemoAccountingEntry['documents'][number]['kind']): string {
  return {
    receipt: 'Reçu',
    invoice_pdf: 'Facture PDF',
    supporting_document: 'Pièce justificative',
  }[kind];
}
