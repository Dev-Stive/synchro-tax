'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Plus,
  Search,
  Scale,
  X,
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

type StatusFilter = 'all' | DemoJournalEntry['status'];
const inputClass =
  'mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
const statusLabels: Record<DemoJournalEntry['status'], string> = {
  posted: 'Comptabilisée',
  draft: 'Brouillon',
  reversed: 'Extournée',
};
const journals = [
  { code: 'BQ', name: 'Banque' },
  { code: 'AC', name: 'Achats' },
  { code: 'VT', name: 'Ventes' },
  { code: 'CS', name: 'Caisse' },
  { code: 'OD', name: 'Opérations diverses' },
];

function formatDate(date: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}

export function DemoJournalEntriesPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const [entries, setEntries] = useState(demoJournalEntries);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [journalFilter, setJournalFilter] = useState('all');
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2026-11-30');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<DemoJournalEntry | null>(null);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    return entries
      .filter((entry) => {
        const matchesSearch =
          !term ||
          `${entry.reference} ${entry.description} ${entry.journalName} ${entry.lines.map((line) => `${line.description} ${line.party ?? ''}`).join(' ')}`
            .toLocaleLowerCase('fr')
            .includes(term);
        const matchesStatus = statusFilter === 'all' || entry.status === statusFilter;
        const matchesJournal = journalFilter === 'all' || entry.journalCode === journalFilter;
        const matchesDates = entry.entryDate >= startDate && entry.entryDate <= endDate;
        return matchesSearch && matchesStatus && matchesJournal && matchesDates;
      })
      .sort(
        (first, second) =>
          second.entryDate.localeCompare(first.entryDate) ||
          second.reference.localeCompare(first.reference),
      );
  }, [endDate, entries, journalFilter, search, startDate, statusFilter]);

  const posted = filtered.filter((entry) => entry.status === 'posted');
  const draftCount = filtered.filter((entry) => entry.status === 'draft').length;
  const postedDebit = posted.reduce(
    (sum, entry) => sum + entry.lines.reduce((lineTotal, line) => lineTotal + line.debit, 0),
    0,
  );
  const postedCredit = posted.reduce(
    (sum, entry) => sum + entry.lines.reduce((lineTotal, line) => lineTotal + line.credit, 0),
    0,
  );

  function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const debitAccountId = String(form.get('debitAccount'));
    const creditAccountId = String(form.get('creditAccount'));
    const amount = Number(form.get('amount'));
    const journalCode = String(form.get('journalCode'));
    const journal = journals.find((item) => item.code === journalCode)!;
    const debitAccount = demoLedgerAccounts.find((item) => item.id === debitAccountId)!;
    const creditAccount = demoLedgerAccounts.find((item) => item.id === creditAccountId)!;
    if (debitAccountId === creditAccountId) {
      setError('Choisissez deux comptes différents pour équilibrer l’écriture.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Le montant doit être supérieur à zéro.');
      return;
    }
    const reference =
      String(form.get('reference')).trim() ||
      `OD-DEMO-${String(entries.length + 1).padStart(4, '0')}`;
    const entry: DemoJournalEntry = {
      id: crypto.randomUUID(),
      entryDate: String(form.get('entryDate')),
      journalCode,
      journalName: journal.name,
      reference,
      description: String(form.get('description')).trim(),
      status: 'draft',
      currency: 'XAF',
      sourceType: 'manual',
      lines: [
        {
          accountId: debitAccount.id,
          debit: amount,
          credit: 0,
          description: String(form.get('description')).trim(),
          party: String(form.get('party')).trim() || undefined,
        },
        {
          accountId: creditAccount.id,
          debit: 0,
          credit: amount,
          description: String(form.get('description')).trim(),
          party: String(form.get('party')).trim() || undefined,
        },
      ],
    };
    setEntries((current) => [entry, ...current]);
    setCreateOpen(false);
    setSelectedEntry(entry);
    event.currentTarget.reset();
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link href={paths.ledger} className="hover:text-foreground inline-flex items-center gap-1">
          <ArrowLeft className="size-4" />
          Grand livre
        </Link>
        <span>/</span>
        <span>Journal des écritures</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium uppercase tracking-wide">
            COMPTABILITÉ GÉNÉRALE
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Journal des écritures
          </h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            Consultez les écritures en partie double, leur journal, leur origine et leur statut.
          </p>
        </div>
        <Button
          onClick={() => {
            setError('');
            setCreateOpen(true);
          }}
          className="h-10 gap-2 px-4"
        >
          <Plus className="size-4" />
          Nouvelle écriture
        </Button>
      </header>

      <section
        aria-label="Résumé des écritures"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Summary
          label="Écritures affichées"
          value={String(filtered.length)}
          detail={`${startDate} au ${endDate}`}
          icon={BookOpen}
        />
        <Summary
          label="Comptabilisées"
          value={String(posted.length)}
          detail="Incluses dans le grand livre"
          icon={CheckCircle2}
          tone="green"
        />
        <Summary
          label="Brouillons"
          value={String(draftCount)}
          detail="Exclus des soldes comptabilisés"
          icon={Clock3}
          tone="amber"
        />
        <Summary
          label="Équilibre de la sélection"
          value={formatLedgerAmount(postedDebit - postedCredit)}
          detail="Écart débit − crédit · attendu 0 XAF"
          icon={Scale}
          tone={postedDebit === postedCredit ? 'green' : 'amber'}
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Écritures comptables</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Chaque écriture possède des lignes de débit et de crédit équilibrées.
            </p>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {filtered.length} résultat{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="border-border bg-muted/20 grid gap-3 border-b p-4 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1.5fr)_1fr_1fr_1fr_1fr]">
          <label className="text-muted-foreground relative text-xs font-medium sm:col-span-2 xl:col-span-1">
            <span>Recherche</span>
            <Search className="pointer-events-none absolute left-3 top-[2.4rem] size-4" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Référence, libellé ou tiers…"
              className={`${inputClass} pl-9`}
            />
          </label>
          <label className="text-muted-foreground text-xs font-medium">
            Journal
            <select
              value={journalFilter}
              onChange={(event) => setJournalFilter(event.target.value)}
              className={inputClass}
            >
              <option value="all">Tous les journaux</option>
              {journals.map((journal) => (
                <option key={journal.code} value={journal.code}>
                  {journal.code} · {journal.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-muted-foreground text-xs font-medium">
            Statut
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className={inputClass}
            >
              <option value="all">Tous les statuts</option>
              <option value="posted">Comptabilisées</option>
              <option value="draft">Brouillons</option>
              <option value="reversed">Extournées</option>
            </select>
          </label>
          <label className="text-muted-foreground text-xs font-medium">
            Du
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="text-muted-foreground text-xs font-medium">
            Au
            <input
              type="date"
              value={endDate}
              min={startDate}
              onChange={(event) => setEndDate(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Date / journal</th>
                <th className="px-4 py-3 font-medium">Référence / libellé</th>
                <th className="px-4 py-3 font-medium">Origine</th>
                <th className="px-4 py-3 text-right font-medium">Débit</th>
                <th className="px-4 py-3 text-right font-medium">Crédit</th>
                <th className="px-4 py-3 text-center font-medium">Lignes</th>
                <th className="px-5 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filtered.map((entry) => {
                const debit = entry.lines.reduce((sum, line) => sum + line.debit, 0);
                const credit = entry.lines.reduce((sum, line) => sum + line.credit, 0);
                return (
                  <tr
                    key={entry.id}
                    className="hover:bg-muted/25 cursor-pointer transition-colors"
                    onClick={() => setSelectedEntry(entry)}
                  >
                    <td className="px-5 py-4">
                      <span className="font-medium tabular-nums">
                        {formatDate(entry.entryDate)}
                      </span>
                      <span className="text-muted-foreground mt-1 block text-xs">
                        {entry.journalCode} · {entry.journalName}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedEntry(entry);
                        }}
                        className="text-left"
                      >
                        <span className="text-primary font-mono text-xs font-semibold hover:underline">
                          {entry.reference}
                        </span>
                        <span className="text-muted-foreground mt-1 block max-w-sm truncate text-xs">
                          {entry.description}
                        </span>
                      </button>
                    </td>
                    <td className="text-muted-foreground px-4 py-4">
                      {sourceLabels[entry.sourceType]}
                    </td>
                    <td className="px-4 py-4 text-right tabular-nums">
                      {formatLedgerAmount(debit)}
                    </td>
                    <td className="px-4 py-4 text-right tabular-nums">
                      {formatLedgerAmount(credit)}
                    </td>
                    <td className="px-4 py-4 text-center tabular-nums">{entry.lines.length}</td>
                    <td className="px-5 py-4">
                      <EntryStatus status={entry.status} />
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <Search className="text-muted-foreground mx-auto size-7" />
                    <p className="mt-3 font-medium">Aucune écriture ne correspond aux filtres</p>
                    <p className="text-muted-foreground mt-1 text-sm">
                      Essayez une autre période, un autre journal ou un autre statut.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-border text-muted-foreground flex items-start gap-2 border-t px-5 py-3 text-xs">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
          <p>
            Les écritures fictives sont équilibrées. Les brouillons restent modifiables dans le
            système réel; ici, toute création est temporaire et locale.
          </p>
        </div>
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Créer une écriture brouillon</DialogTitle>
            <DialogDescription>
              Renseignez deux comptes et un montant : les lignes de débit et de crédit seront
              équilibrées automatiquement.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createDraft} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Date
                <input
                  required
                  type="date"
                  name="entryDate"
                  defaultValue="2026-11-18"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium">
                Journal
                <select name="journalCode" defaultValue="OD" className={inputClass}>
                  {journals.map((journal) => (
                    <option key={journal.code} value={journal.code}>
                      {journal.code} · {journal.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Libellé
                <input
                  required
                  name="description"
                  maxLength={500}
                  placeholder="Ex. Règlement fournisseur"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium">
                Compte au débit
                <select
                  name="debitAccount"
                  defaultValue={demoLedgerAccounts[2]!.id}
                  className={inputClass}
                >
                  {demoLedgerAccounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.number} · {account.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Compte au crédit
                <select
                  name="creditAccount"
                  defaultValue={demoLedgerAccounts[5]!.id}
                  className={inputClass}
                >
                  {demoLedgerAccounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.number} · {account.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Montant
                <input
                  required
                  name="amount"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="0"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium">
                Référence <span className="text-muted-foreground font-normal">(facultatif)</span>
                <input
                  name="reference"
                  maxLength={120}
                  placeholder="Générée si vide"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Tiers <span className="text-muted-foreground font-normal">(facultatif)</span>
                <input
                  name="party"
                  maxLength={200}
                  placeholder="Client ou fournisseur"
                  className={inputClass}
                />
              </label>
            </div>
            {error && (
              <p
                role="alert"
                className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-3 py-2 text-sm"
              >
                {error}
              </p>
            )}
            <p className="text-muted-foreground rounded-lg bg-amber-500/5 p-3 text-xs leading-relaxed">
              La nouvelle écriture reste en brouillon et ne modifie pas le solde du grand livre.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" className="gap-2">
                <Plus className="size-4" />
                Créer le brouillon
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={selectedEntry !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEntry(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          {selectedEntry && (
            <EntryDetails entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function EntryStatus({ status }: { status: DemoJournalEntry['status'] }) {
  const style =
    status === 'posted'
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
      : status === 'draft'
        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
        : 'bg-muted text-muted-foreground';
  const Icon = status === 'posted' ? CheckCircle2 : status === 'draft' ? Clock3 : X;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${style}`}
    >
      <Icon className="size-3.5" />
      {statusLabels[status]}
    </span>
  );
}

function EntryDetails({ entry, onClose }: { entry: DemoJournalEntry; onClose: () => void }) {
  const debit = entry.lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = entry.lines.reduce((sum, line) => sum + line.credit, 0);
  const isBalanced = debit === credit;
  return (
    <>
      <DialogHeader>
        <DialogTitle>{entry.reference}</DialogTitle>
        <DialogDescription>
          {formatDate(entry.entryDate)} · Journal {entry.journalCode} — {entry.journalName}
        </DialogDescription>
      </DialogHeader>
      <div className="bg-muted/35 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <div>
          <p className="text-muted-foreground text-xs">Libellé</p>
          <p className="mt-1 text-sm font-medium">{entry.description}</p>
        </div>
        <EntryStatus status={entry.status} />
      </div>
      <section className="border-border overflow-hidden rounded-xl border">
        <div className="border-border border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Lignes de l’écriture</h3>
        </div>
        <div className="divide-border divide-y">
          {entry.lines.map((line, index) => {
            const account = demoLedgerAccounts.find((item) => item.id === line.accountId);
            return (
              <div
                key={`${entry.id}-${line.accountId}-${index}`}
                className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_120px_120px] sm:items-center"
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
                  Débit {formatLedgerAmount(line.debit)}
                </p>
                <p className="text-sm tabular-nums sm:text-right">
                  Crédit {formatLedgerAmount(line.credit)}
                </p>
              </div>
            );
          })}
        </div>
        <div className="border-border bg-muted/30 grid gap-3 border-t p-4 sm:grid-cols-2">
          <p className="text-sm font-semibold">
            Total débit{' '}
            <span className="float-right tabular-nums">{formatLedgerAmount(debit)}</span>
          </p>
          <p className="text-sm font-semibold">
            Total crédit{' '}
            <span className="float-right tabular-nums">{formatLedgerAmount(credit)}</span>
          </p>
        </div>
      </section>
      <p
        className={`flex items-center gap-2 rounded-lg p-3 text-xs ${isBalanced ? 'bg-emerald-500/5 text-emerald-800 dark:text-emerald-300' : 'bg-destructive/5 text-destructive'}`}
      >
        {isBalanced ? <CheckCircle2 className="size-4" /> : <CircleAlert className="size-4" />}
        {isBalanced
          ? 'Écriture équilibrée en partie double.'
          : 'Écart entre le débit et le crédit.'}
      </p>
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
  tone?: 'blue' | 'green' | 'amber' | 'violet';
}) {
  const colors = {
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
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
