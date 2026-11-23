'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileText,
  Plus,
  Search,
  Users,
  Wallet,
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
import { demoCnpsPayrollRuns } from '@/features/payroll/demo-data';
import { orgPaths } from '@/lib/constants/routes';

type PayrollRun = {
  id: string;
  reference: string;
  period: string;
  periodStart: string;
  periodEnd: string;
  status: 'draft' | 'finalized' | 'cancelled';
  employeeCount: number;
  currency: string;
  grossTotal: number;
  deductionsTotal: number;
  netTotal: number;
  isLocalDraft?: boolean;
};

const periodStarts = ['2026-10-01', '2026-09-01', '2026-08-01', '2026-07-01', '2026-06-01'];
const statusLabels: Record<PayrollRun['status'], string> = {
  draft: 'Brouillon',
  finalized: 'Finalisée',
  cancelled: 'Annulée',
};
const statusStyles: Record<PayrollRun['status'], string> = {
  draft: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  finalized: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  cancelled: 'bg-muted text-muted-foreground',
};
const money = (value: number, currency = 'XAF') =>
  `${new Intl.NumberFormat('fr-FR').format(value)} ${currency}`;

const initialRuns: PayrollRun[] = demoCnpsPayrollRuns.map((run, index) => {
  const periodStart = periodStarts[index] ?? '2026-06-01';
  const year = Number(periodStart.slice(0, 4));
  const month = Number(periodStart.slice(5, 7));
  const periodEnd = `${year}-${String(month).padStart(2, '0')}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;
  return {
    ...run,
    periodStart,
    periodEnd,
    status: 'finalized',
    netTotal: run.grossTotal - run.deductionsTotal,
  };
});

const inputClass =
  'mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

export function DemoPayrollPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const [runs, setRuns] = useState(initialRuns);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PayrollRun['status']>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedRun, setSelectedRun] = useState<PayrollRun | null>(null);
  const [error, setError] = useState('');

  const filteredRuns = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('fr');
    return runs
      .filter((run) => {
        const matchesQuery =
          !query || `${run.reference} ${run.period}`.toLocaleLowerCase('fr').includes(query);
        return matchesQuery && (statusFilter === 'all' || run.status === statusFilter);
      })
      .sort((first, second) => second.periodStart.localeCompare(first.periodStart));
  }, [runs, search, statusFilter]);

  const finalizedRuns = runs.filter((run) => run.status === 'finalized');
  const totals = finalizedRuns.reduce(
    (sum, run) => ({
      employees: sum.employees + run.employeeCount,
      gross: sum.gross + run.grossTotal,
      net: sum.net + run.netTotal,
    }),
    { employees: 0, gross: 0, net: 0 },
  );
  const draftCount = runs.filter((run) => run.status === 'draft').length;

  function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const monthValue = String(form.get('period'));
    const yearText = monthValue.slice(0, 4);
    const monthText = monthValue.slice(5, 7);
    const year = Number(yearText);
    const month = Number(monthText);
    const periodStart = `${yearText}-${monthText}-01`;
    if (runs.some((run) => run.periodStart === periodStart && run.status !== 'cancelled')) {
      setError('Un lot de paie existe déjà pour cette période.');
      return;
    }
    const periodEnd = `${yearText}-${monthText}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;
    const period = new Intl.DateTimeFormat('fr-FR', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, 1)));
    const reference = `PAIE-DEMO-${yearText}-${monthText}-${String(runs.length + 1).padStart(3, '0')}`;
    const draft: PayrollRun = {
      id: crypto.randomUUID(),
      reference,
      period: period.charAt(0).toLocaleUpperCase('fr') + period.slice(1),
      periodStart,
      periodEnd,
      status: 'draft',
      employeeCount: 0,
      currency: 'XAF',
      grossTotal: 0,
      deductionsTotal: 0,
      netTotal: 0,
      isLocalDraft: true,
    };
    setRuns((current) => [draft, ...current]);
    setCreateOpen(false);
    setSelectedRun(draft);
    event.currentTarget.reset();
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link href={paths.dashboard} className="hover:text-foreground">
          Tableau de bord
        </Link>
        <span>/</span>
        <span>Paie</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium uppercase tracking-wide">
            GESTION DU PERSONNEL
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Paie</h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            Préparez les lots de paie par période, suivez les montants et accédez aux déclarations
            CNPS associées.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="h-10 gap-2 px-4">
          <Plus className="size-4" />
          Nouveau lot de paie
        </Button>
      </header>

      <section aria-label="Résumé de la paie" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Lots finalisés"
          value={String(finalizedRuns.length)}
          detail="Périodes de démonstration"
          icon={CheckCircle2}
          tone="green"
        />
        <SummaryCard
          label="Brouillons"
          value={String(draftCount)}
          detail="À compléter et vérifier"
          icon={Clock3}
          tone="amber"
        />
        <SummaryCard
          label="Salariés concernés"
          value={new Intl.NumberFormat('fr-FR').format(totals.employees)}
          detail="Cumul des lots finalisés"
          icon={Users}
        />
        <SummaryCard
          label="Masse salariale brute"
          value={money(totals.gross)}
          detail={`Net cumulé : ${money(totals.net)}`}
          icon={Wallet}
          tone="violet"
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Lots de paie</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Effectif, salaires bruts, retenues et statut par période.
            </p>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {filteredRuns.length} période{filteredRuns.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="border-border bg-muted/20 flex flex-col gap-3 border-b p-4 sm:flex-row">
          <label className="relative min-w-52 flex-1">
            <span className="sr-only">Rechercher un lot</span>
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par période ou référence"
              className={`${inputClass} mt-0 pl-9`}
            />
          </label>
          <label className="sr-only" htmlFor="payroll-status">
            Statut du lot
          </label>
          <select
            id="payroll-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
            className="border-border bg-background h-10 min-w-44 rounded-lg border px-3 text-sm"
          >
            <option value="all">Tous les statuts</option>
            <option value="draft">Brouillon</option>
            <option value="finalized">Finalisée</option>
            <option value="cancelled">Annulée</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Période / référence</th>
                <th className="px-4 py-3 font-medium">Salariés</th>
                <th className="px-4 py-3 font-medium">Brut</th>
                <th className="px-4 py-3 font-medium">Retenues</th>
                <th className="px-4 py-3 font-medium">Net calculé</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-5 py-3 font-medium">Détail</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filteredRuns.map((run) => (
                <tr key={run.id} className="hover:bg-muted/25 transition-colors">
                  <td className="px-5 py-4">
                    <span className="font-medium">{run.period}</span>
                    <span className="text-muted-foreground mt-1 block font-mono text-xs">
                      {run.reference}
                    </span>
                  </td>
                  <td className="px-4 py-4 tabular-nums">{run.employeeCount}</td>
                  <td className="px-4 py-4 tabular-nums">{money(run.grossTotal, run.currency)}</td>
                  <td className="px-4 py-4 tabular-nums">
                    {money(run.deductionsTotal, run.currency)}
                  </td>
                  <td className="px-4 py-4 font-medium tabular-nums">
                    {money(run.netTotal, run.currency)}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[run.status]}`}
                    >
                      {run.status === 'draft' ? (
                        <Clock3 className="size-3.5" />
                      ) : run.status === 'finalized' ? (
                        <CheckCircle2 className="size-3.5" />
                      ) : (
                        <X className="size-3.5" />
                      )}
                      {statusLabels[run.status]}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => setSelectedRun(run)}
                      className="text-primary inline-flex items-center gap-1.5 font-medium hover:underline"
                    >
                      Ouvrir <ArrowRight className="size-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {!filteredRuns.length && (
                <tr>
                  <td colSpan={7} className="text-muted-foreground px-5 py-14 text-center text-sm">
                    Aucun lot ne correspond aux filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-border text-muted-foreground flex items-start gap-2 border-t px-5 py-3 text-xs">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
          <p>
            Les lots et montants affichés sont fictifs. Les retenues ne constituent pas un calcul
            légal de cotisations. Les nouveaux brouillons sont conservés uniquement dans l’état de
            cette page.
          </p>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href={paths.employees}
          className="border-border bg-card hover:border-primary/40 group flex items-center justify-between gap-4 rounded-xl border p-5 shadow-sm transition"
        >
          <div className="flex items-center gap-3">
            <span className="bg-primary/10 text-primary inline-flex size-10 items-center justify-center rounded-xl">
              <Users className="size-5" />
            </span>
            <div>
              <h2 className="font-semibold">Salariés</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Consulter l’effectif et les dossiers employés.
              </p>
            </div>
          </div>
          <ArrowRight className="text-muted-foreground group-hover:text-primary size-4 transition group-hover:translate-x-0.5" />
        </Link>
        <Link
          href={`${paths.declarationCases}?type=cnps`}
          className="border-border bg-card hover:border-primary/40 group flex items-center justify-between gap-4 rounded-xl border p-5 shadow-sm transition"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-400">
              <FileText className="size-5" />
            </span>
            <div>
              <h2 className="font-semibold">Déclarations CNPS</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Accéder aux dossiers sociaux de démonstration.
              </p>
            </div>
          </div>
          <ArrowRight className="text-muted-foreground group-hover:text-primary size-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouveau lot de paie</DialogTitle>
            <DialogDescription>
              Ouvre un brouillon pour une période. Les lignes par salarié et les montants sont à
              compléter avant finalisation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createDraft} className="space-y-4">
            <label className="block text-sm font-medium">
              Période de paie
              <input
                required
                name="period"
                type="month"
                defaultValue="2026-11"
                className={inputClass}
              />
            </label>
            {error && (
              <p
                role="alert"
                className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-3 py-2 text-sm"
              >
                {error}
              </p>
            )}
            <p className="text-muted-foreground rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed">
              Le brouillon commence à zéro salarié et zéro montant. Les valeurs seront déterminées
              par les lignes de paie, sans appliquer de taux de cotisation non validé.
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
        open={selectedRun !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedRun(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          {selectedRun && (
            <PayrollRunDetail
              run={selectedRun}
              paths={paths}
              onClose={() => setSelectedRun(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function PayrollRunDetail({
  run,
  paths,
  onClose,
}: {
  run: PayrollRun;
  paths: ReturnType<typeof orgPaths>;
  onClose: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{run.reference}</DialogTitle>
        <DialogDescription>
          {run.period} · période du {run.periodStart} au {run.periodEnd}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <Metric label="Salariés" value={String(run.employeeCount)} icon={Users} />
        <Metric
          label="Statut"
          value={statusLabels[run.status]}
          icon={run.status === 'finalized' ? CheckCircle2 : Clock3}
        />
        <Metric label="Total brut" value={money(run.grossTotal, run.currency)} icon={Wallet} />
        <Metric
          label="Retenues"
          value={money(run.deductionsTotal, run.currency)}
          icon={CircleAlert}
        />
        <Metric label="Net calculé" value={money(run.netTotal, run.currency)} icon={Wallet} />
        <Metric label="Devise" value={run.currency} icon={CalendarDays} />
      </div>
      <div className="border-border bg-muted/25 rounded-xl border p-4">
        <p className="text-sm font-medium">Lignes de paie</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {run.employeeCount
            ? `${run.employeeCount} lignes fictives agrégées. Les noms et montants individuels ne sont pas simulés sur cet aperçu.`
            : 'Aucune ligne salariée pour le moment. Ajoute des salariés au brouillon avant de calculer les totaux.'}
        </p>
      </div>
      {run.isLocalDraft ? (
        <p className="text-muted-foreground rounded-lg bg-amber-500/5 p-3 text-xs">
          Ce brouillon est temporaire et reste dans la démonstration locale.
        </p>
      ) : (
        <Link
          href={paths.payrollRunDetail(run.id)}
          className="text-primary inline-flex items-center gap-2 text-sm font-medium hover:underline"
        >
          Ouvrir la fiche de paie détaillée <ArrowRight className="size-4" />
        </Link>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Fermer
        </Button>
      </DialogFooter>
    </>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'blue',
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Users;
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
      <p className="mt-4 text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
      <p className="text-muted-foreground mt-2 text-xs">{detail}</p>
    </article>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Users;
}) {
  return (
    <article className="border-border bg-card rounded-xl border p-4">
      <div className="text-muted-foreground flex items-center gap-2">
        <Icon className="size-4" />
        <span className="text-xs">{label}</span>
      </div>
      <p className="mt-2 font-semibold tabular-nums">{value}</p>
    </article>
  );
}
