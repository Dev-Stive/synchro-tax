import type { ReactNode } from 'react';

import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileText,
  Plus,
  Receipt,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { orgPaths } from '@/lib/constants/routes';

const cashflow = [
  { month: 'Mai', income: 46, expense: 24 },
  { month: 'Juin', income: 58, expense: 36 },
  { month: 'Juil', income: 50, expense: 31 },
  { month: 'Août', income: 72, expense: 43 },
  { month: 'Sept', income: 63, expense: 38 },
  { month: 'Oct', income: 88, expense: 51 },
];

const obligations = [
  {
    title: 'TVA — déclaration mensuelle',
    period: 'Octobre 2026',
    date: '18 nov.',
    days: 'Dans 1 jour',
    urgent: true,
  },
  {
    title: 'Retenue à la source',
    period: 'Octobre 2026',
    date: '20 nov.',
    days: 'Dans 3 jours',
    urgent: true,
  },
  {
    title: 'Acompte IS',
    period: '4ᵉ trimestre 2026',
    date: '30 nov.',
    days: 'Dans 13 jours',
    urgent: false,
  },
];

const activity = [
  {
    icon: FileCheck2,
    tone: 'text-emerald-600 bg-emerald-500/10',
    title: 'Déclaration TVA préparée',
    detail: 'Octobre 2026 · Brouillon enregistré',
    time: 'Il y a 24 min',
  },
  {
    icon: Receipt,
    tone: 'text-blue-600 bg-blue-500/10',
    title: 'Facture FAC-2026-0084 réglée',
    detail: 'ETS Mboa Services · 485 000 XAF',
    time: 'Aujourd’hui, 09:42',
  },
  {
    icon: FileText,
    tone: 'text-amber-600 bg-amber-500/10',
    title: 'Justificatif ajouté',
    detail: 'Achat de fournitures · 72 500 XAF',
    time: 'Hier, 16:18',
  },
];

function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`border-border bg-card text-card-foreground rounded-xl border shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

export function DemoDashboard({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm">
            Mardi 17 novembre 2026 · Bon retour, Nadia
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Vue d’ensemble</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Voici la situation de votre activité aujourd’hui.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Notifications"
            className="border-border bg-card text-muted-foreground hover:bg-accent inline-flex size-10 items-center justify-center rounded-lg border"
          >
            <Bell className="size-4" />
          </button>
          <Link
            href={paths.invoiceNew}
            className="bg-primary text-primary-foreground inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium shadow-sm hover:opacity-90"
          >
            <Plus className="size-4" /> Nouvelle facture
          </Link>
        </div>
      </header>

      <section aria-label="Indicateurs clés" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          icon={Wallet}
          label="Chiffre d’affaires"
          value="4 820 000"
          suffix="XAF"
          note="Ce mois-ci"
          trend="+12,8 %"
          trendUp
        />
        <Metric
          icon={Receipt}
          label="Factures à régler"
          value="1 310 000"
          suffix="XAF"
          note="2 factures avec un solde ouvert"
          trend="1 en retard"
        />
        <Metric
          icon={CalendarDays}
          label="Échéances fiscales"
          value="3"
          suffix="à venir"
          note="La prochaine dans 1 jour"
          trend="À surveiller"
        />
        <Metric
          icon={FileCheck2}
          label="Déclarations en cours"
          value="2"
          suffix="dossiers"
          note="1 brouillon · 1 en révision"
          trend="À compléter"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Panel>
          <div className="border-border flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">Trésorerie</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Recettes et dépenses validées · 6 derniers mois
              </p>
            </div>
            <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
              Mai — Oct. 2026
            </span>
          </div>
          <div className="p-5">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-muted-foreground text-sm">Solde net sur la période</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  + 8 460 000 <span className="text-muted-foreground text-sm font-medium">XAF</span>
                </p>
              </div>
              <div className="text-muted-foreground flex gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <i className="bg-primary size-2 rounded-full" /> Recettes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-amber-500" /> Dépenses
                </span>
              </div>
            </div>
            <div
              className="grid h-44 grid-cols-6 items-end gap-3 sm:gap-5"
              role="img"
              aria-label="Graphique des recettes et dépenses mensuelles de mai à octobre"
            >
              {cashflow.map((item) => (
                <div
                  key={item.month}
                  className="flex h-full flex-col items-center justify-end gap-2"
                >
                  <div className="flex h-[145px] w-full items-end justify-center gap-1.5">
                    <div
                      title={`Recettes ${item.income}%`}
                      className="bg-primary/85 w-3/12 max-w-7 rounded-t-sm"
                      style={{ height: `${item.income}%` }}
                    />
                    <div
                      title={`Dépenses ${item.expense}%`}
                      className="w-3/12 max-w-7 rounded-t-sm bg-amber-500/75"
                      style={{ height: `${item.expense}%` }}
                    />
                  </div>
                  <span className="text-muted-foreground text-xs">{item.month}</span>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="border-border flex items-start justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">Prochaines échéances</h2>
              <p className="text-muted-foreground mt-1 text-sm">Vos obligations fiscales à venir</p>
            </div>
            <CalendarDays className="text-muted-foreground mt-0.5 size-4" />
          </div>
          <div className="divide-border divide-y px-5">
            {obligations.map((item) => (
              <div key={item.title} className="flex items-start gap-3 py-4">
                <span
                  className={`mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${item.urgent ? 'bg-amber-500/10 text-amber-600' : 'bg-muted text-muted-foreground'}`}
                >
                  <Clock3 className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {item.period} · Échéance {item.date}
                  </p>
                  <p
                    className={`mt-1 text-xs font-medium ${item.urgent ? 'text-amber-600' : 'text-muted-foreground'}`}
                  >
                    {item.days}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="border-border border-t px-5 py-3">
            <Link
              href={paths.taxObligations}
              className="text-primary inline-flex items-center gap-1 text-sm font-medium hover:underline"
            >
              Voir toutes les obligations <ArrowRight className="size-4" />
            </Link>
          </div>
        </Panel>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Panel>
          <div className="border-border flex items-start justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">Activité récente</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Les dernières opérations sur votre espace
              </p>
            </div>
            <CheckCircle2 className="text-muted-foreground mt-0.5 size-4" />
          </div>
          <div className="divide-border divide-y px-5">
            {activity.map(({ icon: Icon, ...item }) => (
              <div key={item.title} className="flex items-center gap-3 py-4">
                <span
                  className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${item.tone}`}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  <p className="text-muted-foreground mt-1 truncate text-xs">{item.detail}</p>
                </div>
                <span className="text-muted-foreground hidden whitespace-nowrap text-xs sm:block">
                  {item.time}
                </span>
              </div>
            ))}
          </div>
          <div className="border-border border-t px-5 py-3">
            <Link
              href={paths.accountingEntries}
              className="text-primary inline-flex items-center gap-1 text-sm font-medium hover:underline"
            >
              Consulter l’activité <ArrowRight className="size-4" />
            </Link>
          </div>
        </Panel>

        <Panel>
          <div className="border-border border-b px-5 py-4">
            <h2 className="font-semibold">À traiter</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Quelques actions pour rester à jour
            </p>
          </div>
          <div className="space-y-3 p-5">
            <TodoLink
              href={paths.declarationCases}
              icon={FileCheck2}
              title="Finaliser la déclaration TVA"
              detail="Brouillon · Octobre 2026"
            />
            <TodoLink
              href={paths.invoices}
              icon={Receipt}
              title="Relancer les factures en retard"
              detail="2 factures · 610 000 XAF"
            />
            <TodoLink
              href={paths.accountingEntries}
              icon={ArrowDownLeft}
              title="Joindre un justificatif"
              detail="1 dépense sans pièce liée"
            />
          </div>
        </Panel>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Données de démonstration · valeurs fictives pour l’aperçu de l’interface
      </p>
    </main>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  suffix,
  note,
  trend,
  trendUp = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  suffix: string;
  note: string;
  trend: string;
  trendUp?: boolean;
}) {
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span className="bg-primary/8 text-primary inline-flex size-9 items-center justify-center rounded-lg">
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tabular-nums">
        {value}
        <span className="text-muted-foreground ml-1.5 text-xs font-medium">{suffix}</span>
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{note}</span>
        <span
          className={`inline-flex items-center gap-1 font-medium ${trendUp ? 'text-emerald-600' : 'text-amber-600'}`}
        >
          {trendUp && <ArrowUpRight className="size-3.5" />}
          {trend}
        </span>
      </div>
    </Panel>
  );
}

function TodoLink({
  href,
  icon: Icon,
  title,
  detail,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className="border-border hover:bg-accent group flex items-center gap-3 rounded-lg border p-3 transition-colors"
    >
      <span className="bg-muted text-muted-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-lg">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="text-muted-foreground mt-1 block truncate text-xs">{detail}</span>
      </span>
      <ArrowRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
