'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Download,
  FileMinus2,
  FilePlus2,
  FileText,
  Search,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  demoInvoices,
  formatInvoiceMoney,
  getAllDemoInvoices,
  getInvoiceBalance,
  getInvoiceDisplayStatus,
  type DemoInvoice,
} from '@/features/invoicing/invoices/demo-data';
import { openInvoicePdf } from '@/features/invoicing/invoices/invoice-pdf';
import { orgPaths } from '@/lib/constants/routes';

type InvoiceState = ReturnType<typeof getInvoiceDisplayStatus>;

const stateLabels: Record<InvoiceState, string> = {
  draft: 'Brouillon',
  cancelled: 'Annulée',
  'credit-note': 'Avoir émis',
  paid: 'Payée',
  partial: 'Partiellement réglée',
  overdue: 'En retard',
  issued: 'À régler',
};

const stateColors: Record<InvoiceState, string> = {
  draft: 'bg-muted text-muted-foreground',
  cancelled: 'bg-muted text-muted-foreground',
  'credit-note': 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  paid: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  partial: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  overdue: 'bg-red-500/10 text-red-700 dark:text-red-400',
  issued: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
};

const stateIcons: Record<InvoiceState, LucideIcon> = {
  draft: FileText,
  cancelled: CircleAlert,
  'credit-note': FileMinus2,
  paid: CheckCircle2,
  partial: Clock3,
  overdue: CircleAlert,
  issued: Wallet,
};

export function DemoInvoicesPage({
  organizationId,
  search = '',
  status = 'all',
  type = 'all',
}: {
  organizationId: string;
  search?: string;
  status?: string;
  type?: string;
}) {
  const [invoices, setInvoices] = useState(demoInvoices);
  useEffect(() => setInvoices(getAllDemoInvoices()), []);

  const paths = orgPaths(organizationId);
  const query = search.trim().toLocaleLowerCase('fr');
  const filtered = invoices.filter((invoice) => {
    const matchesSearch =
      !query ||
      `${invoice.number ?? 'brouillon'} ${invoice.party} ${invoice.partyEmail}`
        .toLocaleLowerCase('fr')
        .includes(query);
    const matchesType = type === 'all' || invoice.docType === type;
    const matchesStatus = status === 'all' || getInvoiceDisplayStatus(invoice) === status;
    return matchesSearch && matchesType && matchesStatus;
  });
  const invoiceDocs = invoices.filter((invoice) => invoice.docType === 'invoice');
  const receivable = invoiceDocs
    .filter((invoice) => invoice.status === 'issued')
    .reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0);
  const overdue = invoiceDocs
    .filter((invoice) => getInvoiceDisplayStatus(invoice) === 'overdue')
    .reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0);
  const partialCount = invoiceDocs.filter(
    (invoice) => getInvoiceDisplayStatus(invoice) === 'partial',
  ).length;
  const creditTotal = invoices
    .filter((invoice) => invoice.docType === 'credit_note')
    .reduce((sum, invoice) => sum + invoice.total, 0);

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
        <span>Facturation</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">VENTES ET RÈGLEMENTS</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Factures</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Retrouvez vos factures, règlements et avoirs dans un même espace.
          </p>
        </div>
        <Link
          href={`${paths.invoicing}/invoices/new`}
          className="bg-primary text-primary-foreground inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium hover:opacity-90"
        >
          <FilePlus2 className="size-4" /> Nouvelle facture
        </Link>
      </header>

      <section
        aria-label="Résumé de la facturation"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Summary
          label="Reste à encaisser"
          value={formatInvoiceMoney(receivable)}
          detail="Factures émises, hors paiements en attente"
          icon={Wallet}
        />
        <Summary
          label="En retard"
          value={formatInvoiceMoney(overdue)}
          detail="Solde des factures échues"
          icon={CircleAlert}
          tone="red"
        />
        <Summary
          label="Règlements partiels"
          value={String(partialCount)}
          detail="Factures avec un solde restant"
          icon={Clock3}
          tone="amber"
        />
        <Summary
          label="Avoirs émis"
          value={formatInvoiceMoney(creditTotal)}
          detail="Valeur faciale des avoirs de la période"
          icon={FileMinus2}
          tone="violet"
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Documents de vente</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Le solde tient compte des paiements confirmés et des avoirs imputés.
            </p>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {filtered.length} document{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        <form
          method="get"
          className="border-border bg-muted/25 grid gap-3 border-b p-4 sm:grid-cols-[minmax(220px,1fr)_180px_210px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Rechercher un document ou un client</span>
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              name="search"
              defaultValue={search}
              placeholder="N° facture ou client"
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none"
            />
          </label>
          <label>
            <span className="sr-only">Type de document</span>
            <select
              name="type"
              defaultValue={type}
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none"
            >
              <option value="all">Factures et avoirs</option>
              <option value="invoice">Factures</option>
              <option value="credit_note">Avoirs</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Statut du règlement</span>
            <select
              name="status"
              defaultValue={status}
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none"
            >
              <option value="all">Tous les statuts</option>
              {Object.entries(stateLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="border-border bg-background hover:bg-accent h-10 rounded-lg border px-4 text-sm font-medium">
            Filtrer
          </button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Document</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Date d’échéance</th>
                <th className="px-4 py-3 text-right font-medium">Total TTC</th>
                <th className="px-4 py-3 text-right font-medium">Solde</th>
                <th className="px-5 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filtered.map((invoice) => (
                <InvoiceRow key={invoice.id} invoice={invoice} organizationId={organizationId} />
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-muted-foreground px-5 py-12 text-center text-sm">
                    Aucun document ne correspond à ces filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-border text-muted-foreground border-t px-5 py-3 text-xs">
          Un paiement « En attente de confirmation » ne réduit pas le solde affiché, conformément à
          la vue des soldes de factures.
        </div>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Données de démonstration · factures, clients et paiements fictifs
      </p>
    </main>
  );
}

function InvoiceRow({ invoice, organizationId }: { invoice: DemoInvoice; organizationId: string }) {
  const paths = orgPaths(organizationId);
  const state = getInvoiceDisplayStatus(invoice);
  const Icon = stateIcons[state];
  const due = invoice.dueDate ? formatDate(invoice.dueDate) : '—';
  return (
    <tr className="hover:bg-muted/25 transition-colors">
      <td className="px-5 py-4">
        <Link
          href={paths.invoiceDetail(invoice.id)}
          className="text-primary font-semibold hover:underline"
        >
          {invoice.number ?? 'Brouillon'}
        </Link>
        <span className="text-muted-foreground mt-1 block text-xs">
          {invoice.docType === 'credit_note' ? 'Avoir' : 'Facture'}
        </span>
      </td>
      <td className="px-4 py-4">
        <span className="font-medium">{invoice.party}</span>
        <span className="text-muted-foreground mt-1 block text-xs">{invoice.partyEmail}</span>
      </td>
      <td className="text-muted-foreground px-4 py-4 tabular-nums">{due}</td>
      <td className="px-4 py-4 text-right font-medium tabular-nums">
        {formatInvoiceMoney(invoice.total, invoice.currency)}
      </td>
      <td className="px-4 py-4 text-right font-medium tabular-nums">
        {invoice.docType === 'credit_note'
          ? '—'
          : formatInvoiceMoney(getInvoiceBalance(invoice), invoice.currency)}
      </td>
      <td className="px-5 py-4">
        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${stateColors[state]}`}
        >
          <Icon className="size-3.5" />
          {stateLabels[state]}
        </span>
      </td>
    </tr>
  );
}

export function DemoInvoiceDetailById({
  invoiceId,
  organizationId,
}: {
  invoiceId: string;
  organizationId: string;
}) {
  const [invoice, setInvoice] = useState(
    () => demoInvoices.find((item) => item.id === invoiceId) ?? null,
  );
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setInvoice(getAllDemoInvoices().find((item) => item.id === invoiceId) ?? null);
    setLoaded(true);
  }, [invoiceId]);

  if (!invoice && !loaded) {
    return (
      <main className="text-muted-foreground mx-auto max-w-3xl px-4 py-10 text-center text-sm">
        Chargement de la facture…
      </main>
    );
  }

  if (!invoice) {
    return (
      <main className="mx-auto max-w-3xl space-y-3 px-4 py-10 text-center">
        <h1 className="text-xl font-semibold">Facture introuvable</h1>
        <p className="text-muted-foreground text-sm">
          Cette facture n’est pas présente dans les données de démonstration de ce navigateur.
        </p>
        <Link
          href={orgPaths(organizationId).invoices}
          className="bg-primary text-primary-foreground inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium"
        >
          Retour aux factures
        </Link>
      </main>
    );
  }

  return <DemoInvoiceDetail invoice={invoice} organizationId={organizationId} />;
}

export function DemoInvoiceDetail({
  invoice,
  organizationId,
}: {
  invoice: DemoInvoice;
  organizationId: string;
}) {
  const [pdfError, setPdfError] = useState('');
  const paths = orgPaths(organizationId);
  const status = getInvoiceDisplayStatus(invoice);
  const Icon = stateIcons[status];
  const paid =
    invoice.docType === 'invoice'
      ? invoice.payments
          .filter((payment) => payment.status === 'confirmed')
          .reduce((sum, payment) => sum + payment.appliedAmount, 0)
      : 0;
  const linkedInvoice = invoice.creditedInvoiceId
    ? demoInvoices.find((item) => item.id === invoice.creditedInvoiceId)
    : undefined;
  const creditNoteDetails = invoice.appliedCredits.map((credit) => ({
    ...credit,
    invoice: demoInvoices.find(
      (item) => item.docType === 'credit_note' && item.number === credit.number,
    ),
  }));

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      {invoice.docType === 'invoice' && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setPdfError(
                openInvoicePdf(invoice)
                  ? ''
                  : 'Autorise les fenêtres contextuelles pour ouvrir le document à enregistrer en PDF.',
              );
            }}
            className="bg-primary text-primary-foreground inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition hover:opacity-90"
          >
            <Download className="size-4" /> Exporter en PDF
          </button>
        </div>
      )}
      {pdfError && (
        <p role="alert" className="text-destructive text-right text-sm">
          {pdfError}
        </p>
      )}
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.invoices}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Factures
        </Link>
        <span>/</span>
        <span>{invoice.number ?? 'Brouillon'}</span>
      </div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">
            {invoice.docType === 'credit_note' ? 'AVOIR' : 'FACTURE'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {invoice.number ?? 'Brouillon de facture'}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            {invoice.party} · Émise le {formatDate(invoice.issueDate)}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${stateColors[status]}`}
        >
          <Icon className="size-4" />
          {stateLabels[status]}
        </span>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <Metric
          label={invoice.docType === 'credit_note' ? 'Valeur de l’avoir' : 'Total TTC'}
          value={formatInvoiceMoney(invoice.total, invoice.currency)}
        />
        <Metric
          label={invoice.docType === 'credit_note' ? 'Imputé sur la facture' : 'Montant réglé'}
          value={
            invoice.docType === 'credit_note'
              ? formatInvoiceMoney(
                  linkedInvoice?.appliedCredits.find((credit) => credit.number === invoice.number)
                    ?.amountApplied ?? 0,
                  invoice.currency,
                )
              : formatInvoiceMoney(paid, invoice.currency)
          }
        />
        <Metric
          label={invoice.docType === 'credit_note' ? 'Facture créditée' : 'Solde restant'}
          value={
            invoice.docType === 'credit_note'
              ? (invoice.creditedInvoiceNumber ?? '—')
              : formatInvoiceMoney(getInvoiceBalance(invoice), invoice.currency)
          }
        />
      </section>

      <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">
              {invoice.docType === 'credit_note' ? 'Lignes de l’avoir' : 'Articles et prestations'}
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Client : {invoice.party} · {invoice.partyEmail}
            </p>
          </div>
          {invoice.dueDate && (
            <span className="text-muted-foreground text-sm">
              Échéance : {formatDate(invoice.dueDate)}
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Description</th>
                <th className="px-4 py-3 text-right font-medium">Qté</th>
                <th className="px-4 py-3 text-right font-medium">Prix unitaire</th>
                <th className="px-4 py-3 text-right font-medium">TVA</th>
                <th className="px-5 py-3 text-right font-medium">Total TTC</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {invoice.lines.map((line) => (
                <tr key={line.position}>
                  <td className="px-5 py-4 font-medium">{line.description}</td>
                  <td className="px-4 py-4 text-right tabular-nums">{line.quantity}</td>
                  <td className="px-4 py-4 text-right tabular-nums">
                    {formatInvoiceMoney(line.unitPrice, invoice.currency)}
                  </td>
                  <td className="text-muted-foreground px-4 py-4 text-right">{line.taxRate}%</td>
                  <td className="px-5 py-4 text-right font-medium tabular-nums">
                    {formatInvoiceMoney(line.net + line.tax, invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-border ml-auto max-w-sm space-y-2 border-t p-5">
          <Total label="Sous-total HT" value={invoice.subtotal} currency={invoice.currency} />
          <Total label="Taxes" value={invoice.taxTotal} currency={invoice.currency} />
          <div className="border-border border-t pt-2">
            <Total label="Total TTC" value={invoice.total} currency={invoice.currency} strong />
          </div>
        </div>
      </section>

      {invoice.docType === 'invoice' && (
        <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
          <div className="border-border border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <Banknote className="text-primary size-4" />
              <h2 className="font-semibold">Règlements</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Les règlements en attente ne sont pas comptés dans le montant payé.
            </p>
          </div>
          {invoice.payments.length > 0 ? (
            <div className="divide-border divide-y px-5">
              {invoice.payments.map((payment) => (
                <div key={payment.id} className="flex flex-wrap items-center gap-3 py-4">
                  <span
                    className={`inline-flex size-9 items-center justify-center rounded-lg ${payment.status === 'confirmed' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}
                  >
                    <Banknote className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {paymentMethod(payment.method)} · {formatDate(payment.paidOn)}
                    </p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {payment.note ?? `Référence de règlement de démonstration`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium tabular-nums">
                      {formatInvoiceMoney(payment.amount, invoice.currency)}
                    </p>
                    <span
                      className={`mt-1 inline-block text-xs ${payment.status === 'confirmed' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}
                    >
                      {payment.status === 'confirmed'
                        ? 'Confirmé'
                        : payment.status === 'pending_confirmation'
                          ? 'En attente de confirmation'
                          : payment.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground px-5 py-6 text-sm">Aucun règlement enregistré.</p>
          )}
        </section>
      )}

      {invoice.docType === 'invoice' && (
        <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
          <div className="border-border border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <FileMinus2 className="text-primary size-4" />
              <h2 className="font-semibold">Avoirs imputés</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Avoirs affectés à cette facture et déduits de son solde.
            </p>
          </div>
          {creditNoteDetails.length ? (
            <div className="divide-border divide-y px-5">
              {creditNoteDetails.map((credit) => (
                <Link
                  key={credit.number}
                  href={credit.invoice ? paths.invoiceDetail(credit.invoice.id) : paths.creditNotes}
                  className="hover:text-primary flex items-center gap-3 py-4"
                >
                  <span className="inline-flex size-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-700 dark:text-violet-400">
                    <FileMinus2 className="size-4" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-medium">{credit.number}</span>
                    <span className="text-muted-foreground mt-1 block text-xs">
                      Imputé le {formatDate(credit.appliedAt)}
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">
                    − {formatInvoiceMoney(credit.amountApplied, invoice.currency)}
                  </span>
                  <ArrowRight className="text-muted-foreground size-4" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground px-5 py-6 text-sm">
              Aucun avoir imputé sur cette facture.
            </p>
          )}
        </section>
      )}

      {invoice.docType === 'credit_note' && (
        <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
          <div className="border-border border-b px-5 py-4">
            <h2 className="font-semibold">Facture d’origine</h2>
            <p className="text-muted-foreground mt-1 text-sm">Facture associée à cet avoir.</p>
          </div>
          <div className="p-5">
            {linkedInvoice ? (
              <Link
                href={paths.invoiceDetail(linkedInvoice.id)}
                className="border-border hover:bg-accent flex items-center gap-3 rounded-lg border p-4"
              >
                <span className="bg-primary/8 text-primary inline-flex size-9 items-center justify-center rounded-lg">
                  <FileText className="size-4" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{linkedInvoice.number}</span>
                  <span className="text-muted-foreground mt-1 block text-xs">
                    {linkedInvoice.party} ·{' '}
                    {formatInvoiceMoney(linkedInvoice.total, linkedInvoice.currency)}
                  </span>
                </span>
                <ArrowRight className="text-muted-foreground size-4" />
              </Link>
            ) : (
              <p className="text-muted-foreground text-sm">Facture d’origine non disponible.</p>
            )}
          </div>
        </section>
      )}
      <p className="text-muted-foreground text-center text-xs">
        Données de démonstration · aucun document ni règlement réel
      </p>
    </main>
  );
}

function Summary({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'blue',
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: 'blue' | 'red' | 'amber' | 'violet';
}) {
  const tones = {
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    red: 'bg-red-500/10 text-red-700 dark:text-red-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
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

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="mt-2 font-semibold tabular-nums">{value}</p>
    </article>
  );
}

function Total({
  label,
  value,
  currency,
  strong = false,
}: {
  label: string;
  value: number;
  currency: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-5 text-sm ${strong ? 'font-semibold' : 'text-muted-foreground'}`}
    >
      <span>{label}</span>
      <span className="tabular-nums">{formatInvoiceMoney(value, currency)}</span>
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

function paymentMethod(method: DemoInvoice['payments'][number]['method']): string {
  return {
    cash: 'Espèces',
    bank_transfer: 'Virement bancaire',
    mobile_money: 'Mobile Money',
    other: 'Autre moyen',
  }[method];
}
