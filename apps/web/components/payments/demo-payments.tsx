'use client';

import { useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  FileText,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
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

type FlowType = 'income' | 'expense' | 'fixed';
type PaymentEntry = {
  id: string;
  title: string;
  category: string;
  date: string;
  amount: number;
  type: FlowType;
  party: string;
  proof?: string;
};
type MonthFlow = { month: string; income: number; expense: number };

const initialEntries: PaymentEntry[] = [
  {
    id: '1',
    title: 'Vente de bétail',
    category: 'Ventes',
    date: '2026-11-17',
    amount: 1850000,
    type: 'income',
    party: 'Marché central',
  },
  {
    id: '2',
    title: 'Loyer du bureau',
    category: 'Loyer',
    date: '2026-11-15',
    amount: 250000,
    type: 'fixed',
    party: 'SCI du Centre',
    proof: 'Quittance-loyer-novembre.pdf',
  },
  {
    id: '3',
    title: 'Facture d’électricité',
    category: 'Énergie',
    date: '2026-11-14',
    amount: 68500,
    type: 'expense',
    party: 'ENEO',
    proof: 'Facture-ENEO-11-2026.pdf',
  },
  {
    id: '4',
    title: 'Vente de viande',
    category: 'Ventes',
    date: '2026-11-12',
    amount: 620000,
    type: 'income',
    party: 'Boucherie du marché',
  },
  {
    id: '5',
    title: 'Abonnement internet',
    category: 'Télécommunications',
    date: '2026-11-10',
    amount: 35000,
    type: 'fixed',
    party: 'Orange Cameroun',
    proof: 'Reçu-internet.pdf',
  },
  {
    id: '6',
    title: 'Transport des animaux',
    category: 'Transport',
    date: '2026-11-08',
    amount: 120000,
    type: 'expense',
    party: 'Trans Bétail SARL',
  },
  {
    id: '7',
    title: 'Vente de fourrage',
    category: 'Ventes',
    date: '2026-11-05',
    amount: 410000,
    type: 'income',
    party: 'Ferme de la vallée',
  },
  {
    id: '8',
    title: 'Rémunérations',
    category: 'Salaires',
    date: '2026-11-03',
    amount: 540000,
    type: 'fixed',
    party: 'Équipe de l’exploitation',
  },
];

const initialMonths: MonthFlow[] = [
  { month: 'Juin', income: 1920000, expense: 1180000 },
  { month: 'Juil.', income: 2450000, expense: 1460000 },
  { month: 'Août', income: 2180000, expense: 1330000 },
  { month: 'Sept.', income: 2840000, expense: 1640000 },
  { month: 'Oct.', income: 2630000, expense: 1720000 },
  { month: 'Nov.', income: 2880000, expense: 1013500 },
];

const money = (amount: number) => `${new Intl.NumberFormat('fr-FR').format(amount)} XAF`;
const formatDate = (date: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Douala',
  }).format(new Date(`${date}T12:00:00`));

export function DemoPaymentsPage() {
  const [entries, setEntries] = useState(initialEntries);
  const [months, setMonths] = useState(initialMonths);
  const [dialogType, setDialogType] = useState<FlowType | null>(null);
  const [proofName, setProofName] = useState('');
  const income = entries
    .filter((item) => item.type === 'income')
    .reduce((sum, item) => sum + item.amount, 0);
  const expenses = entries
    .filter((item) => item.type !== 'income')
    .reduce((sum, item) => sum + item.amount, 0);
  const fixedCharges = entries
    .filter((item) => item.type === 'fixed')
    .reduce((sum, item) => sum + item.amount, 0);
  const maxFlow = Math.max(...months.flatMap((month) => [month.income, month.expense]));
  const expenseByCategory = entries
    .filter((item) => item.type !== 'income')
    .reduce<Record<string, number>>(
      (totals, item) => ({
        ...totals,
        [item.category]: (totals[item.category] ?? 0) + item.amount,
      }),
      {},
    );
  const categoryRows = Object.entries(expenseByCategory).sort((left, right) => right[1] - left[1]);
  const maxCategoryAmount = Math.max(...categoryRows.map(([, amount]) => amount), 1);
  const title =
    dialogType === 'income'
      ? 'Nouveau revenu'
      : dialogType === 'fixed'
        ? 'Ajouter une charge fixe'
        : 'Nouvelle dépense';

  function closeDialog(open: boolean) {
    if (!open) {
      setDialogType(null);
      setProofName('');
    }
  }

  function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialogType) return;
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get('amount'));
    const date = String(form.get('date'));
    const newEntry: PaymentEntry = {
      id: crypto.randomUUID(),
      title: String(form.get('title')),
      category: String(form.get('category')),
      date,
      amount,
      type: dialogType,
      party: String(form.get('party') || '—'),
      proof: proofName || undefined,
    };
    setEntries((current) => [newEntry, ...current]);
    setMonths((current) =>
      current.map((month, index) =>
        index === current.length - 1
          ? {
              ...month,
              income: month.income + (dialogType === 'income' ? amount : 0),
              expense: month.expense + (dialogType === 'income' ? 0 : amount),
            }
          : month,
      ),
    );
    setDialogType(null);
    setProofName('');
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">SUIVI FINANCIER</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Revenus et dépenses
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Suivez les entrées d’argent, les dépenses et les charges récurrentes de l’activité.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-10 gap-2 px-4 text-sm"
            onClick={() => setDialogType('income')}
          >
            <Plus className="size-4" />
            Nouveau revenu
          </Button>
          <Button
            variant="outline"
            className="h-10 gap-2 px-4 text-sm"
            onClick={() => setDialogType('fixed')}
          >
            <CalendarDays className="size-4" />
            Charge fixe
          </Button>
          <Button className="h-10 gap-2 px-4 text-sm" onClick={() => setDialogType('expense')}>
            <Plus className="size-4" />
            Nouvelle dépense
          </Button>
        </div>
      </header>

      <section aria-label="Résumé financier" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Revenus enregistrés"
          amount={money(income)}
          detail="Entrées de la période"
          icon={TrendingUp}
          tone="green"
        />
        <SummaryCard
          label="Dépenses enregistrées"
          amount={money(expenses)}
          detail="Charges fixes et ponctuelles"
          icon={TrendingDown}
          tone="blue"
        />
        <SummaryCard
          label="Charges fixes"
          amount={money(fixedCharges)}
          detail={`${entries.filter((item) => item.type === 'fixed').length} charges récurrentes`}
          icon={CalendarDays}
          tone="violet"
        />
        <SummaryCard
          label="Solde net"
          amount={money(income - expenses)}
          detail="Revenus moins dépenses"
          icon={Wallet}
          tone="neutral"
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-start justify-between gap-4 border-b px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="text-primary size-4" />
              <h2 className="font-semibold">Évolution mensuelle</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Comparaison des revenus et dépenses · Juin à novembre 2026
            </p>
          </div>
          <div className="text-muted-foreground flex gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-emerald-500" />
              Revenus
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-blue-500" />
              Dépenses
            </span>
          </div>
        </div>
        <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_250px]">
          <div
            className="grid h-64 grid-cols-6 items-end gap-3 sm:gap-6"
            role="img"
            aria-label="Graphique des revenus et dépenses mensuels"
          >
            <div className="sr-only">
              Les montants sont comparés par mois dans les barres vertes et bleues.
            </div>
            {months.map((month) => (
              <div
                key={month.month}
                className="flex h-full flex-col items-center justify-end gap-2"
              >
                <div className="flex h-[220px] w-full items-end justify-center gap-1.5">
                  <div
                    title={`Revenus : ${money(month.income)}`}
                    className="w-5/12 max-w-10 rounded-t-md bg-emerald-500/85 transition-all"
                    style={{ height: `${Math.max(5, (month.income / maxFlow) * 100)}%` }}
                  />
                  <div
                    title={`Dépenses : ${money(month.expense)}`}
                    className="w-5/12 max-w-10 rounded-t-md bg-blue-500/75 transition-all"
                    style={{ height: `${Math.max(5, (month.expense / maxFlow) * 100)}%` }}
                  />
                </div>
                <span className="text-muted-foreground text-xs">{month.month}</span>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <div className="border-border rounded-lg border p-4">
              <p className="text-muted-foreground text-xs">Total des revenus</p>
              <p className="mt-2 text-lg font-semibold tabular-nums">{money(income)}</p>
            </div>
            <div className="border-border rounded-lg border p-4">
              <p className="text-muted-foreground text-xs">Total des dépenses</p>
              <p className="mt-2 text-lg font-semibold tabular-nums">{money(expenses)}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-4">
              <p className="text-muted-foreground text-xs">Solde net</p>
              <p
                className={`mt-2 text-lg font-semibold tabular-nums ${income >= expenses ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}
              >
                {money(income - expenses)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <TrendingDown className="text-primary size-4" />
          <div>
            <h2 className="font-semibold">Dépenses par catégorie</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Charges fixes et dépenses ponctuelles de novembre
            </p>
          </div>
        </div>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {categoryRows.map(([category, amount]) => (
            <div key={category} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate">{category}</span>
                <span className="shrink-0 font-medium tabular-nums">{money(amount)}</span>
              </div>
              <div className="bg-muted h-2 overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full bg-blue-500/80 transition-all"
                  style={{ width: `${Math.max(3, (amount / maxCategoryAmount) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
        <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
          <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">Opérations récentes</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Revenus, achats, factures et paiements récurrents
              </p>
            </div>
            <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
              {entries.length} opérations
            </span>
          </div>
          <div className="divide-border divide-y">
            {entries.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <span
                  className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${entry.type === 'income' ? 'bg-emerald-500/10 text-emerald-600' : entry.type === 'fixed' ? 'bg-violet-500/10 text-violet-600' : 'bg-blue-500/10 text-blue-600'}`}
                >
                  {entry.type === 'income' ? (
                    <ArrowDownLeft className="size-5" />
                  ) : entry.type === 'fixed' ? (
                    <Building2 className="size-5" />
                  ) : (
                    <ArrowUpRight className="size-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{entry.title}</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {entry.category} · {entry.party} · {formatDate(entry.date)}
                  </p>
                </div>
                {entry.proof && (
                  <span className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs">
                    <Receipt className="size-3.5" />
                    Justificatif
                  </span>
                )}
                <span
                  className={`whitespace-nowrap text-sm font-semibold tabular-nums ${entry.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'}`}
                >
                  {entry.type === 'income' ? '+' : '−'}
                  {money(entry.amount)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
          <div className="border-border border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <CalendarDays className="text-primary size-4" />
              <h2 className="font-semibold">Charges fixes</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Dépenses récurrentes à suivre chaque mois
            </p>
          </div>
          <div className="divide-border divide-y">
            {entries
              .filter((entry) => entry.type === 'fixed')
              .map((entry) => (
                <div key={entry.id} className="flex items-center gap-3 px-5 py-4">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600">
                    <Building2 className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{entry.title}</p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {entry.category} · {entry.party}
                    </p>
                  </div>
                  <p className="whitespace-nowrap text-sm font-semibold tabular-nums">
                    {money(entry.amount)}
                    <span className="text-muted-foreground text-xs font-normal"> / mois</span>
                  </p>
                </div>
              ))}
            <button
              onClick={() => setDialogType('fixed')}
              className="text-primary hover:bg-muted/40 flex w-full items-center justify-center gap-2 px-5 py-4 text-sm font-medium"
            >
              <Plus className="size-4" />
              Ajouter une charge fixe
            </button>
          </div>
        </section>
      </section>

      <p className="text-muted-foreground text-center text-xs">
        Données de démonstration · les saisies de cette page restent en mémoire le temps de la
        session.
      </p>

      <Dialog open={dialogType !== null} onOpenChange={closeDialog}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {dialogType === 'income'
                ? 'Enregistrez une entrée d’argent et son origine.'
                : dialogType === 'fixed'
                  ? 'Ajoutez un loyer, un abonnement, des salaires ou une autre charge récurrente.'
                  : 'Enregistrez la dépense et ajoutez sa pièce justificative si vous l’avez.'}
            </DialogDescription>
          </DialogHeader>
          <form key={dialogType ?? 'none'} onSubmit={saveEntry} className="space-y-4">
            <label className="block space-y-1.5 text-sm font-medium">
              Libellé
              <input
                name="title"
                required
                placeholder={
                  dialogType === 'fixed'
                    ? 'Ex. Loyer du local'
                    : dialogType === 'income'
                      ? 'Ex. Vente de produits'
                      : 'Ex. Achat de matériel'
                }
                className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                Catégorie
                <select
                  name="category"
                  required
                  defaultValue=""
                  className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                >
                  <option value="" disabled>
                    Choisir
                  </option>
                  {(dialogType === 'income'
                    ? ['Ventes', 'Prestation', 'Autre revenu']
                    : dialogType === 'fixed'
                      ? [
                          'Loyer',
                          'Salaires',
                          'Énergie',
                          'Internet et téléphone',
                          'Assurance',
                          'Autre charge fixe',
                        ]
                      : ['Achats', 'Transport', 'Énergie', 'Entretien', 'Autre dépense']
                  ).map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Montant (XAF)
                <input
                  name="amount"
                  type="number"
                  min="1"
                  required
                  placeholder="0"
                  className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                Date
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue="2026-11-18"
                  className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Tiers / fournisseur
                <input
                  name="party"
                  placeholder="Nom du client ou fournisseur"
                  className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 font-normal outline-none"
                />
              </label>
            </div>
            {dialogType !== 'income' && (
              <label className="block space-y-1.5 text-sm font-medium">
                Justificatif de dépense{' '}
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(event) => setProofName(event.currentTarget.files?.[0]?.name ?? '')}
                  className="border-border bg-background file:bg-muted block w-full rounded-lg border p-2 text-sm font-normal file:mr-3 file:rounded-md file:border-0 file:px-3 file:py-1.5 file:text-xs file:font-medium"
                />
                <span className="text-muted-foreground block text-xs font-normal">
                  Facultatif · PDF ou image. La pièce reste simulée et n’est pas envoyée.
                </span>
              </label>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => closeDialog(false)}>
                Annuler
              </Button>
              <Button type="submit" className="gap-2">
                <Check className="size-4" />
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function SummaryCard({
  label,
  amount,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  amount: string;
  detail: string;
  icon: typeof Wallet;
  tone: 'green' | 'blue' | 'violet' | 'neutral';
}) {
  const tones = {
    green: 'bg-emerald-500/10 text-emerald-600',
    blue: 'bg-blue-500/10 text-blue-600',
    violet: 'bg-violet-500/10 text-violet-600',
    neutral: 'bg-muted text-muted-foreground',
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
      <p className="mt-4 text-2xl font-semibold tabular-nums">{amount}</p>
      <p className="text-muted-foreground mt-2 text-xs">{detail}</p>
    </article>
  );
}
