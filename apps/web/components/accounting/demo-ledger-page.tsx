'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Search,
  Scale,
} from 'lucide-react';

import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { Link } from '@/i18n/navigation';
import {
  demoJournalEntries,
  demoLedgerAccounts,
  formatLedgerAmount,
  type DemoJournalEntry,
} from '@/features/accounting/ledger/demo-data';
import { orgPaths } from '@/lib/constants/routes';

type StatusFilter = 'posted' | 'all' | 'draft' | 'reversed';
type LedgerRow = {
  entry: DemoJournalEntry;
  line: DemoJournalEntry['lines'][number];
  balance: number;
};

const inputClass =
  'h-10 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
const entryStatusLabels = {
  posted: 'Comptabilisée',
  draft: 'Brouillon',
  reversed: 'Extournée',
} as const;

function normalBalance(
  accountKind: (typeof demoLedgerAccounts)[number]['kind'],
  debit: number,
  credit: number,
) {
  return accountKind === 'asset' || accountKind === 'expense' ? debit - credit : credit - debit;
}

function displayDate(date: string) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}

export function DemoLedgerPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const [accountId, setAccountId] = useState(demoLedgerAccounts[2]!.id);
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2026-11-30');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('posted');
  const [search, setSearch] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<DemoJournalEntry | null>(null);

  const account =
    demoLedgerAccounts.find((item) => item.id === accountId) ?? demoLedgerAccounts[0]!;
  const rows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');
    const selectedLines = demoJournalEntries
      .flatMap((entry) =>
        entry.lines.filter((line) => line.accountId === accountId).map((line) => ({ entry, line })),
      )
      .filter(({ entry, line }) => {
        const matchesDate = entry.entryDate >= startDate && entry.entryDate <= endDate;
        const matchesStatus = statusFilter === 'all' || entry.status === statusFilter;
        const matchesSearch =
          !query ||
          `${entry.reference} ${entry.description} ${entry.journalName} ${line.description} ${line.party ?? ''}`
            .toLocaleLowerCase('fr')
            .includes(query);
        return matchesDate && matchesStatus && matchesSearch;
      })
      .sort(
        (first, second) =>
          first.entry.entryDate.localeCompare(second.entry.entryDate) ||
          first.entry.reference.localeCompare(second.entry.reference),
      );
    return selectedLines.reduce<{ balance: number; rows: LedgerRow[] }>(
      (result, { entry, line }) => {
        const balance =
          result.balance +
          (entry.status === 'posted' ? normalBalance(account.kind, line.debit, line.credit) : 0);
        return { balance, rows: [...result.rows, { entry, line, balance }] };
      },
      { balance: 0, rows: [] },
    ).rows;
  }, [account.kind, accountId, endDate, search, startDate, statusFilter]);

  const postedRows = rows.filter((row) => row.entry.status === 'posted');
  const debitTotal = postedRows.reduce((sum, row) => sum + row.line.debit, 0);
  const creditTotal = postedRows.reduce((sum, row) => sum + row.line.credit, 0);
  const closingBalance = normalBalance(account.kind, debitTotal, creditTotal);
  const totalDebitsAllAccounts = demoJournalEntries
    .filter((entry) => entry.status === 'posted')
    .flatMap((entry) => entry.lines)
    .reduce((sum, line) => sum + line.debit, 0);
  const totalCreditsAllAccounts = demoJournalEntries
    .filter((entry) => entry.status === 'posted')
    .flatMap((entry) => entry.lines)
    .reduce((sum, line) => sum + line.credit, 0);

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.dashboard}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" />
          Tableau de bord
        </Link>
        <span>/</span>
        <span>Grand livre</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium uppercase tracking-wide">
            COMPTABILITÉ GÉNÉRALE
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Grand livre</h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            Consultez les mouvements des comptes, les écritures associées et le solde progressif de
            la période.
          </p>
        </div>
        <Link
          href={paths.journalEntries}
          className="border-border bg-card hover:bg-accent inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium"
        >
          <BookOpen className="size-4" />
          Journal des écritures
        </Link>
      </header>

      <section
        aria-label="Filtres du grand livre"
        className="border-border bg-card grid gap-3 rounded-xl border p-4 shadow-sm md:grid-cols-2 xl:grid-cols-[minmax(260px,1.4fr)_1fr_1fr_1fr_minmax(200px,1fr)] xl:items-end"
      >
        <label className="text-muted-foreground text-xs font-medium">
          Compte comptable
          <select
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            className={`${inputClass} text-foreground mt-1.5 w-full`}
          >
            {demoLedgerAccounts
              .filter((item) => item.isPostable)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.number} · {item.label}
                </option>
              ))}
          </select>
        </label>
        <label className="text-muted-foreground text-xs font-medium">
          Du
          <input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className={`${inputClass} text-foreground mt-1.5 w-full`}
          />
        </label>
        <label className="text-muted-foreground text-xs font-medium">
          Au
          <input
            type="date"
            value={endDate}
            min={startDate}
            onChange={(event) => setEndDate(event.target.value)}
            className={`${inputClass} text-foreground mt-1.5 w-full`}
          />
        </label>
        <label className="text-muted-foreground text-xs font-medium">
          Statut
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            className={`${inputClass} text-foreground mt-1.5 w-full`}
          >
            <option value="posted">Comptabilisées</option>
            <option value="all">Toutes</option>
            <option value="draft">Brouillons</option>
            <option value="reversed">Extournées</option>
          </select>
        </label>
        <label className="text-muted-foreground relative text-xs font-medium">
          <span>Recherche</span>
          <Search className="text-muted-foreground pointer-events-none absolute left-3 top-[2.4rem] size-4" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Référence, libellé, tiers…"
            className={`${inputClass} text-foreground mt-1.5 w-full pl-9`}
          />
        </label>
      </section>

      <section
        aria-label="Résumé du compte sélectionné"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Summary
          label="Compte sélectionné"
          value={account.number}
          detail={account.label}
          icon={BookOpen}
        />
        <Summary
          label="Mouvements débit"
          value={formatLedgerAmount(debitTotal)}
          detail={`${postedRows.length} ligne${postedRows.length === 1 ? '' : 's'} comptabilisée${postedRows.length === 1 ? '' : 's'}`}
          icon={ArrowDownLeft}
          tone="blue"
        />
        <Summary
          label="Mouvements crédit"
          value={formatLedgerAmount(creditTotal)}
          detail="Sur la période filtrée"
          icon={ArrowUpRight}
          tone="violet"
        />
        <Summary
          label="Solde de la sélection"
          value={formatLedgerAmount(closingBalance)}
          detail={
            account.kind === 'asset' || account.kind === 'expense'
              ? 'Solde débiteur net'
              : 'Solde créditeur net'
          }
          icon={Scale}
          tone={closingBalance < 0 ? 'amber' : 'green'}
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="text-primary size-4" />
              <h2 className="font-semibold">Mouvements du compte {account.number}</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              {account.label} · du {displayDate(startDate)} au {displayDate(endDate)}
            </p>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {rows.length} ligne{rows.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Date / journal</th>
                <th className="px-4 py-3 font-medium">Référence / libellé</th>
                <th className="px-4 py-3 font-medium">Tiers</th>
                <th className="px-4 py-3 text-right font-medium">Débit</th>
                <th className="px-4 py-3 text-right font-medium">Crédit</th>
                <th className="px-4 py-3 text-right font-medium">Solde progressif</th>
                <th className="px-5 py-3 font-medium">État</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {rows.map(({ entry, line, balance }, index) => (
                <tr
                  key={`${entry.id}-${line.accountId}`}
                  className="hover:bg-muted/25 cursor-pointer transition-colors"
                  onClick={() => setSelectedEntry(entry)}
                >
                  <td className="px-5 py-4">
                    <span className="font-medium tabular-nums">{displayDate(entry.entryDate)}</span>
                    <span className="text-muted-foreground mt-1 block text-xs">
                      {entry.journalCode} · {entry.journalName}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      className="text-left"
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedEntry(entry);
                      }}
                    >
                      <span className="text-primary font-mono text-xs font-semibold hover:underline">
                        {entry.reference}
                      </span>
                      <span className="text-muted-foreground mt-1 block max-w-sm truncate text-xs">
                        {line.description || entry.description}
                      </span>
                    </button>
                  </td>
                  <td className="text-muted-foreground px-4 py-4">{line.party ?? '—'}</td>
                  <td className="px-4 py-4 text-right tabular-nums">
                    {line.debit ? formatLedgerAmount(line.debit) : '—'}
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums">
                    {line.credit ? formatLedgerAmount(line.credit) : '—'}
                  </td>
                  <td className="px-4 py-4 text-right font-medium tabular-nums">
                    {entry.status === 'posted' ? formatLedgerAmount(balance) : '—'}
                  </td>
                  <td className="px-5 py-4">
                    <EntryStatus status={entry.status} />
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <Search className="text-muted-foreground mx-auto size-7" />
                    <p className="mt-3 font-medium">Aucun mouvement pour ces critères</p>
                    <p className="text-muted-foreground mt-1 text-sm">
                      Essayez un autre compte, une autre période ou un autre statut.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
            {postedRows.length > 0 && (
              <tfoot className="border-border bg-muted/30 border-t-2 font-semibold">
                <tr>
                  <td colSpan={3} className="px-5 py-3 text-right">
                    Totaux comptabilisés
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatLedgerAmount(debitTotal)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatLedgerAmount(creditTotal)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatLedgerAmount(closingBalance)}
                  </td>
                  <td className="px-5 py-3" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <div className="border-border text-muted-foreground flex flex-wrap items-start justify-between gap-3 border-t px-5 py-3 text-xs">
          <p>Les brouillons et les extournes ne modifient pas le solde comptabilisé.</p>
          <p>
            Exemple de partie double équilibrée : {formatLedgerAmount(totalDebitsAllAccounts)} au
            débit · {formatLedgerAmount(totalCreditsAllAccounts)} au crédit.
          </p>
        </div>
      </section>

      <p className="text-muted-foreground text-center text-xs">
        Grand livre de démonstration · soldes calculés à partir des seules écritures fictives
        affichées · aucun enregistrement en base
      </p>
      <Dialog
        open={selectedEntry !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEntry(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          {selectedEntry && (
            <JournalEntryDetails entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function EntryStatus({ status }: { status: DemoJournalEntry['status'] }) {
  const statusClass =
    status === 'posted'
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
      : status === 'draft'
        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
        : 'bg-muted text-muted-foreground';
  const Icon = status === 'posted' ? CheckCircle2 : status === 'draft' ? Clock3 : ArrowRightLeft;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusClass}`}
    >
      <Icon className="size-3.5" />
      {entryStatusLabels[status]}
    </span>
  );
}

function JournalEntryDetails({ entry, onClose }: { entry: DemoJournalEntry; onClose: () => void }) {
  const debit = entry.lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = entry.lines.reduce((sum, line) => sum + line.credit, 0);
  return (
    <>
      <DialogHeader>
        <DialogTitle>{entry.reference}</DialogTitle>
        <DialogDescription>
          {displayDate(entry.entryDate)} · Journal {entry.journalCode} — {entry.journalName}
        </DialogDescription>
      </DialogHeader>
      <div className="bg-muted/35 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <div>
          <p className="text-muted-foreground text-xs">Libellé de l’écriture</p>
          <p className="mt-1 text-sm font-medium">{entry.description}</p>
        </div>
        <EntryStatus status={entry.status} />
      </div>
      <section className="border-border overflow-hidden rounded-xl border">
        <div className="border-border border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Lignes en partie double</h3>
        </div>
        <div className="divide-border divide-y">
          {entry.lines.map((line, index) => {
            const account = demoLedgerAccounts.find((item) => item.id === line.accountId);
            return (
              <div
                key={`${entry.id}-${line.accountId}-${index}`}
                className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_130px_130px] sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium">
                    {account?.number} · {account?.label}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {line.description}
                    {line.party ? ` · ${line.party}` : ''}
                  </p>
                </div>
                <p className="text-sm tabular-nums sm:text-right">
                  {line.debit ? formatLedgerAmount(line.debit) : '—'}
                </p>
                <p className="text-sm tabular-nums sm:text-right">
                  {line.credit ? formatLedgerAmount(line.credit) : '—'}
                </p>
              </div>
            );
          })}
        </div>
        <div className="border-border bg-muted/30 grid grid-cols-2 gap-3 border-t p-4 text-sm font-semibold">
          <p>
            Total débit{' '}
            <span className="float-right tabular-nums">{formatLedgerAmount(debit)}</span>
          </p>
          <p>
            Total crédit{' '}
            <span className="float-right tabular-nums">{formatLedgerAmount(credit)}</span>
          </p>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        <MiniDetail label="Origine" value={sourceLabels[entry.sourceType]} icon={FileText} />
        <MiniDetail label="Devise" value={entry.currency} icon={CalendarDays} />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Fermer
        </Button>
      </DialogFooter>
    </>
  );
}

const sourceLabels: Record<DemoJournalEntry['sourceType'], string> = {
  accounting_entry: 'Recette ou dépense',
  invoice: 'Facture',
  invoice_payment: 'Paiement de facture',
  payroll_run: 'Lot de paie',
  manual: 'Saisie manuelle',
};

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
  icon: typeof BookOpen;
  tone?: 'blue' | 'green' | 'violet' | 'amber';
}) {
  const colors = {
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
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
      <p className="mt-4 truncate text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
      <p className="text-muted-foreground mt-2 truncate text-xs">{detail}</p>
    </article>
  );
}

function MiniDetail({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof BookOpen;
}) {
  return (
    <div className="border-border rounded-lg border p-3">
      <div className="text-muted-foreground flex items-center gap-2">
        <Icon className="size-4" />
        <span className="text-xs">{label}</span>
      </div>
      <p className="mt-1.5 text-sm font-medium">{value}</p>
    </div>
  );
}
