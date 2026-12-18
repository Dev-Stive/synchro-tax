import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  Scale,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  demoMonthlyCashflow,
  demoTrialBalance,
  formatReportMoney,
} from '@/features/accounting/reports/demo-data';
import { orgPaths } from '@/lib/constants/routes';

export function DemoAccountingReports({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const income = demoMonthlyCashflow.reduce((sum, month) => sum + month.income, 0);
  const expense = demoMonthlyCashflow.reduce((sum, month) => sum + month.expense, 0);
  const debit = demoTrialBalance.reduce((sum, account) => sum + account.debit, 0);
  const credit = demoTrialBalance.reduce((sum, account) => sum + account.credit, 0);
  const maxValue = Math.max(
    ...demoMonthlyCashflow.flatMap((month) => [month.income, month.expense]),
  );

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
        <span>Rapports comptables</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">SYNTHESE COMPTABLE</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Rapports comptables
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Balance par compte et evolution mensuelle des recettes et depenses.
          </p>
        </div>
        <span className="border-border bg-card text-muted-foreground rounded-lg border px-3 py-2 text-sm">
          Mai - octobre 2026
        </span>
      </header>

      <nav aria-label="Rapports disponibles" className="flex flex-wrap gap-2">
        <a
          href="#cashflow"
          className="border-border bg-card hover:bg-accent inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
        >
          <BarChart3 className="text-primary size-4" /> Recettes et depenses
        </a>
        <a
          href="#trial-balance"
          className="border-border bg-card hover:bg-accent inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
        >
          <Scale className="text-primary size-4" /> Balance par compte
        </a>
        <Link
          href={paths.ledger}
          className="border-border bg-card hover:bg-accent inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
        >
          <BookOpenCheck className="text-primary size-4" /> Grand livre
        </Link>
      </nav>

      <section
        aria-label="Resume de la periode"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Summary
          label="Recettes validees"
          value={formatReportMoney(income)}
          icon={ArrowUpRight}
          tone="green"
        />
        <Summary
          label="Depenses validees"
          value={formatReportMoney(expense)}
          icon={ArrowDownRight}
          tone="blue"
        />
        <Summary
          label="Resultat net"
          value={formatReportMoney(income - expense)}
          icon={BarChart3}
          tone="violet"
        />
        <Summary
          label="Balance comptable"
          value={debit === credit ? 'Equilibree' : 'A verifier'}
          detail={`${formatReportMoney(debit)} debit · ${formatReportMoney(credit)} credit`}
          icon={CheckCircle2}
          tone="green"
        />
      </section>

      <section
        id="cashflow"
        className="border-border bg-card text-card-foreground scroll-mt-6 overflow-hidden rounded-xl border shadow-sm"
      >
        <div className="border-border flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="text-primary size-4" />
              <h2 className="font-semibold">Evolution mensuelle des recettes et depenses</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Totaux mensuels issus des ecritures comptables validees.
            </p>
          </div>
          <div className="text-muted-foreground flex gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-emerald-500" /> Recettes
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-blue-500" /> Depenses
            </span>
          </div>
        </div>
        <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(220px,0.6fr)] lg:p-6">
          <div
            className="grid h-64 grid-cols-6 items-end gap-3 sm:gap-6"
            role="img"
            aria-label="Recettes et depenses mensuelles de mai a octobre 2026"
          >
            {demoMonthlyCashflow.map((month) => (
              <div
                key={month.month}
                className="flex h-full flex-col items-center justify-end gap-2"
              >
                <div className="flex h-[220px] w-full items-end justify-center gap-1.5">
                  <div
                    title={`Recettes : ${formatReportMoney(month.income)}`}
                    className="w-5/12 max-w-10 rounded-t-md bg-emerald-500/85"
                    style={{ height: `${Math.max(7, (month.income / maxValue) * 100)}%` }}
                  />
                  <div
                    title={`Depenses : ${formatReportMoney(month.expense)}`}
                    className="w-5/12 max-w-10 rounded-t-md bg-blue-500/75"
                    style={{ height: `${Math.max(7, (month.expense / maxValue) * 100)}%` }}
                  />
                </div>
                <span className="text-muted-foreground text-xs">{month.month}</span>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <div className="border-border rounded-lg border p-4">
              <p className="text-muted-foreground text-xs font-medium">Total recettes</p>
              <p className="mt-2 text-xl font-semibold tabular-nums">{formatReportMoney(income)}</p>
            </div>
            <div className="border-border rounded-lg border p-4">
              <p className="text-muted-foreground text-xs font-medium">Total depenses</p>
              <p className="mt-2 text-xl font-semibold tabular-nums">
                {formatReportMoney(expense)}
              </p>
            </div>
            <p className="text-muted-foreground px-1 text-xs leading-relaxed">
              Les ecritures corrigees sont exclues du mois concerne ; leur ecriture de correction
              est comptabilisee a sa date.
            </p>
          </div>
        </div>
        <div className="border-border overflow-x-auto border-t">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Mois</th>
                <th className="px-4 py-3 text-right font-medium">Recettes</th>
                <th className="px-4 py-3 text-right font-medium">Depenses</th>
                <th className="px-5 py-3 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {demoMonthlyCashflow.map((month) => (
                <tr key={month.month}>
                  <td className="px-5 py-3 font-medium">{month.month} 2026</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatReportMoney(month.income)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatReportMoney(month.expense)}
                  </td>
                  <td className="px-5 py-3 text-right font-medium tabular-nums">
                    {formatReportMoney(month.income - month.expense)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="trial-balance"
        className="border-border bg-card text-card-foreground scroll-mt-6 overflow-hidden rounded-xl border shadow-sm"
      >
        <div className="border-border flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="text-primary size-4" />
              <h2 className="font-semibold">Balance par compte</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Debits, credits et soldes des ecritures comptabilisees.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-3.5" /> Debit = credit
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Compte</th>
                <th className="px-4 py-3 font-medium">Nature</th>
                <th className="px-4 py-3 text-right font-medium">Debit</th>
                <th className="px-4 py-3 text-right font-medium">Credit</th>
                <th className="px-5 py-3 text-right font-medium">Solde</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {demoTrialBalance.map((account) => {
                const balance = account.debit - account.credit;
                return (
                  <tr key={account.number} className="hover:bg-muted/25">
                    <td className="px-5 py-3">
                      <span className="text-muted-foreground mr-3 font-mono text-xs">
                        {account.number}
                      </span>
                      <span className="font-medium">{account.label}</span>
                    </td>
                    <td className="text-muted-foreground px-4 py-3">{account.kind}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatReportMoney(account.debit)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatReportMoney(account.credit)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatReportMoney(Math.abs(balance))}{' '}
                      <span className="text-muted-foreground text-xs font-normal">
                        {balance > 0 ? 'Debiteur' : balance < 0 ? 'Crediteur' : 'Solde nul'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-border bg-muted/30 border-t-2 font-semibold">
              <tr>
                <td colSpan={2} className="px-5 py-3">
                  Totaux
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatReportMoney(debit)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatReportMoney(credit)}</td>
                <td className="px-5 py-3 text-right tabular-nums">
                  {formatReportMoney(Math.abs(debit - credit))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="border-border text-muted-foreground border-t px-5 py-3 text-xs">
          Rapport de demonstration en partie double. Les montants et periodes sont fictifs.
        </div>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Donnees de demonstration · sans connexion au backend
      </p>
    </main>
  );
}

function Summary({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  icon: LucideIcon;
  tone: 'green' | 'blue' | 'violet';
}) {
  const tones = {
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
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
      {detail && <p className="text-muted-foreground mt-2 text-xs">{detail}</p>}
    </article>
  );
}
