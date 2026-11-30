import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CircleAlert,
  FileDown,
  FileText,
  Landmark,
  Link2,
  Search,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  demoAccountTransactions,
  demoFinancialAccounts,
  demoImportBatches,
  formatTreasuryMoney,
  getAccountTransactions,
  getFinancialAccountBalance,
  type DemoAccountTransaction,
  type DemoFinancialAccount,
} from '@/features/treasury/demo-data';
import { orgPaths } from '@/lib/constants/routes';

const accountIcons: Record<DemoFinancialAccount['kind'], LucideIcon> = {
  bank: Landmark,
  cash: Wallet,
  mobile_money: Smartphone,
  other: Building2,
};
const sourceLabels = {
  manual: 'Saisie manuelle',
  import: 'Import de relevé',
  api: 'API bancaire',
  provider: 'Opérateur',
};
const matchLabels = { unmatched: 'À rapprocher', matched: 'Rapproché', ignored: 'Ignoré' };

export function DemoTreasuryOverview({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const unmatched = demoAccountTransactions.filter(
    (transaction) => transaction.matchStatus === 'unmatched',
  );
  const totalBalance = demoFinancialAccounts.reduce(
    (sum, account) => sum + getFinancialAccountBalance(account.id),
    0,
  );
  const recent = [...demoAccountTransactions]
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, 5);
  const appliedBatches = demoImportBatches.filter((batch) => batch.status === 'applied').length;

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
        <span>Trésorerie</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">COMPTES ET RAPPROCHEMENT</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Trésorerie</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Suivez les soldes de vos comptes et rapprochez les mouvements avec votre comptabilité.
          </p>
        </div>
        <Link
          href={`${paths.treasury}/account-transactions?match_status=unmatched`}
          className="bg-primary text-primary-foreground inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium hover:opacity-90"
        >
          <Link2 className="size-4" /> Rapprocher les opérations
        </Link>
      </header>
      <section aria-label="Résumé de trésorerie" className="grid gap-4 sm:grid-cols-3">
        <Summary
          label="Solde total des comptes"
          value={formatTreasuryMoney(totalBalance)}
          detail={`${demoFinancialAccounts.length} comptes actifs`}
          icon={Wallet}
        />
        <Summary
          label="Mouvements à rapprocher"
          value={String(unmatched.length)}
          detail="Sans écriture comptable associée"
          icon={CircleAlert}
          tone="amber"
        />
        <Summary
          label="Relevés importés"
          value={String(demoImportBatches.length)}
          detail={`${appliedBatches} lot${appliedBatches === 1 ? '' : 's'} appliqué${appliedBatches === 1 ? '' : 's'}`}
          icon={FileDown}
          tone="blue"
        />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Comptes financiers</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Soldes calculés à partir du solde d’ouverture et des mouvements enregistrés.
            </p>
          </div>
          <Link
            href={paths.financialAccounts}
            className="text-primary inline-flex items-center gap-1 text-sm font-medium hover:underline"
          >
            Tous les comptes <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {demoFinancialAccounts.map((account) => (
            <AccountCard key={account.id} account={account} organizationId={organizationId} />
          ))}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
          <div className="border-border flex items-center justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="font-semibold">Mouvements récents</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Mouvements importés, reçus et saisis
              </p>
            </div>
            <Link
              href={`${paths.treasury}/account-transactions`}
              className="text-primary text-sm font-medium hover:underline"
            >
              Tout voir
            </Link>
          </div>
          <div className="divide-border divide-y">
            {recent.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                organizationId={organizationId}
              />
            ))}
          </div>
        </section>
        <section className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <Link2 className="size-4" />
            </span>
            <div>
              <h2 className="font-semibold">Rapprochement à terminer</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Associez les mouvements bancaires aux écritures correspondantes.
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {unmatched.slice(0, 3).map((transaction) => (
              <Link
                key={transaction.id}
                href={`${paths.treasury}/account-transactions/${transaction.id}`}
                className="border-border hover:bg-accent flex items-center gap-3 rounded-lg border p-3"
              >
                <span className="bg-muted text-muted-foreground inline-flex size-8 shrink-0 items-center justify-center rounded-lg">
                  <CircleAlert className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {transaction.description}
                  </span>
                  <span className="text-muted-foreground mt-1 block text-xs">
                    {formatShortDate(transaction.date)}
                  </span>
                </span>
                <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
                  {transaction.amount < 0 ? '−' : '+'}
                  {formatTreasuryMoney(transaction.amount)}
                </span>
              </Link>
            ))}
          </div>
          <Link
            href={`${paths.treasury}/account-transactions?match_status=unmatched`}
            className="text-primary mt-4 inline-flex items-center gap-1 text-sm font-medium hover:underline"
          >
            Voir les {unmatched.length} mouvements à rapprocher <ArrowRight className="size-4" />
          </Link>
        </section>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Données de démonstration · soldes et mouvements fictifs
      </p>
    </main>
  );
}

export function DemoFinancialAccountsPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const total = demoFinancialAccounts.reduce(
    (sum, account) => sum + getFinancialAccountBalance(account.id),
    0,
  );
  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.treasury}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Trésorerie
        </Link>
        <span>/</span>
        <span>Comptes</span>
      </div>
      <header>
        <p className="text-primary text-sm font-medium">TRÉSORERIE</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Comptes financiers
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Banques, comptes de monnaie mobile et caisses de l’organisation.
        </p>
      </header>
      <section className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
        <p className="text-muted-foreground text-sm">Solde total des comptes</p>
        <p className="mt-2 text-3xl font-semibold tabular-nums">{formatTreasuryMoney(total)}</p>
        <p className="text-muted-foreground mt-1 text-xs">
          Solde d’ouverture + mouvements enregistrés
        </p>
      </section>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {demoFinancialAccounts.map((account) => (
          <AccountCard key={account.id} account={account} organizationId={organizationId} />
        ))}
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Données de démonstration · références de compte masquées
      </p>
    </main>
  );
}

export function DemoFinancialAccountDetail({
  account,
  organizationId,
}: {
  account: DemoFinancialAccount;
  organizationId: string;
}) {
  const paths = orgPaths(organizationId);
  const Icon = accountIcons[account.kind];
  const transactions = getAccountTransactions(account.id);
  const unmatched = transactions.filter((item) => item.matchStatus === 'unmatched').length;
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.financialAccounts}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Comptes financiers
        </Link>
        <span>/</span>
        <span>{account.name}</span>
      </div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="bg-primary/8 text-primary inline-flex size-12 items-center justify-center rounded-xl">
            <Icon className="size-5" />
          </span>
          <div>
            <p className="text-primary text-sm font-medium">{account.provider}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{account.name}</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Référence {account.maskedReference ?? 'non renseignée'} · {account.currency}
            </p>
          </div>
        </div>
        <Link
          href={`${paths.treasury}/account-transactions?account=${account.id}`}
          className="border-border bg-card hover:bg-accent inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium"
        >
          Voir les mouvements <ArrowRight className="size-4" />
        </Link>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        <Metric
          label="Solde courant"
          value={formatTreasuryMoney(getFinancialAccountBalance(account.id), account.currency)}
        />
        <Metric
          label="Solde d’ouverture"
          value={formatTreasuryMoney(account.openingBalance, account.currency)}
        />
        <Metric label="À rapprocher" value={String(unmatched)} />
      </section>
      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border border-b px-5 py-4">
          <h2 className="font-semibold">Mouvements du compte</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Depuis l’ouverture du compte le {formatLongDate(account.openingDate)}.
          </p>
        </div>
        <div className="divide-border divide-y">
          {transactions.map((transaction) => (
            <TransactionRow
              key={transaction.id}
              transaction={transaction}
              organizationId={organizationId}
            />
          ))}
        </div>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Compte fictif · seuls les derniers chiffres sont affichés
      </p>
    </main>
  );
}

export function DemoTransactionsPage({
  organizationId,
  search = '',
  accountId = 'all',
  matchStatus = 'all',
  source = 'all',
}: {
  organizationId: string;
  search?: string;
  accountId?: string;
  matchStatus?: string;
  source?: string;
}) {
  const paths = orgPaths(organizationId);
  const query = search.trim().toLocaleLowerCase('fr');
  const filtered = demoAccountTransactions
    .filter((transaction) => {
      const matchesQuery =
        !query ||
        `${transaction.description} ${transaction.externalId ?? ''} ${transaction.accountingEntryNumber ?? ''}`
          .toLocaleLowerCase('fr')
          .includes(query);
      return (
        matchesQuery &&
        (accountId === 'all' || transaction.accountId === accountId) &&
        (matchStatus === 'all' || transaction.matchStatus === matchStatus) &&
        (source === 'all' || transaction.source === source)
      );
    })
    .sort((left, right) => right.date.localeCompare(left.date));
  const pendingCount = demoAccountTransactions.filter(
    (item) => item.matchStatus === 'unmatched',
  ).length;
  const importedCount = demoAccountTransactions.filter((item) => item.source === 'import').length;
  const importedBatches = demoImportBatches.length;
  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.treasury}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Trésorerie
        </Link>
        <span>/</span>
        <span>Mouvements</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">RAPPROCHEMENT BANCAIRE</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Mouvements de comptes
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Mouvements saisis, importés ou reçus d’un fournisseur bancaire.
          </p>
        </div>
        <Link
          href={`${paths.treasury}/import-batches`}
          className="border-border bg-card hover:bg-accent inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium"
        >
          <FileDown className="size-4" /> Lots d’import
        </Link>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        <Summary
          label="À rapprocher"
          value={String(pendingCount)}
          detail="Aucune écriture liée"
          icon={CircleAlert}
          tone="amber"
        />
        <Summary
          label="Mouvements importés"
          value={String(importedCount)}
          detail={`${importedBatches} lots d’import connus`}
          icon={FileDown}
          tone="blue"
        />
        <Summary
          label="Rapprochés"
          value={String(
            demoAccountTransactions.filter((item) => item.matchStatus === 'matched').length,
          )}
          detail="Reliés à une écriture comptable"
          icon={CheckCircle2}
          tone="green"
        />
      </section>
      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Tous les mouvements</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Le statut rapproché exige un lien avec une écriture validée.
            </p>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {filtered.length} mouvement{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        <form
          method="get"
          className="border-border bg-muted/25 grid gap-3 border-b p-4 sm:grid-cols-[minmax(220px,1fr)_220px_190px_190px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Rechercher un mouvement</span>
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              name="search"
              defaultValue={search}
              placeholder="Description, identifiant, écriture"
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none"
            />
          </label>
          <label>
            <span className="sr-only">Compte financier</span>
            <select
              name="account"
              defaultValue={accountId}
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none"
            >
              <option value="all">Tous les comptes</option>
              {demoFinancialAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.provider} · {account.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Statut de rapprochement</span>
            <select
              name="match_status"
              defaultValue={matchStatus}
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none"
            >
              <option value="all">Tous les statuts</option>
              <option value="unmatched">À rapprocher</option>
              <option value="matched">Rapproché</option>
              <option value="ignored">Ignoré</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Origine du mouvement</span>
            <select
              name="source"
              defaultValue={source}
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none"
            >
              <option value="all">Toutes les origines</option>
              <option value="import">Import de relevé</option>
              <option value="provider">Opérateur</option>
              <option value="api">API bancaire</option>
              <option value="manual">Saisie manuelle</option>
            </select>
          </label>
          <button className="border-border bg-background hover:bg-accent h-10 rounded-lg border px-4 text-sm font-medium">
            Filtrer
          </button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[930px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Mouvement</th>
                <th className="px-4 py-3 font-medium">Compte</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 text-right font-medium">Montant</th>
                <th className="px-4 py-3 font-medium">Origine</th>
                <th className="px-5 py-3 font-medium">Rapprochement</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filtered.map((transaction) => (
                <TransactionTableRow
                  key={transaction.id}
                  transaction={transaction}
                  organizationId={organizationId}
                />
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-muted-foreground px-5 py-12 text-center text-sm">
                    Aucun mouvement ne correspond aux filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-border text-muted-foreground border-t px-5 py-3 text-xs">
          Les mouvements ignorés restent visibles dans l’historique du compte, mais ne sont pas
          rapprochés.
        </div>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Données de démonstration · mouvements et lots fictifs
      </p>
    </main>
  );
}

export function DemoAccountTransactionDetail({
  transaction,
  organizationId,
}: {
  transaction: DemoAccountTransaction;
  organizationId: string;
}) {
  const paths = orgPaths(organizationId);
  const account = demoFinancialAccounts.find((item) => item.id === transaction.accountId)!;
  const batch = transaction.importBatchId
    ? demoImportBatches.find((item) => item.id === transaction.importBatchId)
    : undefined;
  const positive = transaction.amount > 0;
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={`${paths.treasury}/account-transactions`}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Mouvements
        </Link>
        <span>/</span>
        <span>Détail</span>
      </div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">MOUVEMENT DE COMPTE</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {transaction.description}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            {account.provider} · {account.name}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${transaction.matchStatus === 'matched' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : transaction.matchStatus === 'unmatched' ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400' : 'bg-muted text-muted-foreground'}`}
        >
          {transaction.matchStatus === 'matched' ? (
            <CheckCircle2 className="size-4" />
          ) : (
            <CircleAlert className="size-4" />
          )}
          {matchLabels[transaction.matchStatus]}
        </span>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        <Metric
          label="Montant"
          value={`${positive ? '+' : '−'}${formatTreasuryMoney(transaction.amount, transaction.currency)}`}
        />
        <Metric label="Date de valeur" value={formatLongDate(transaction.date)} />
        <Metric label="Origine" value={sourceLabels[transaction.source]} />
      </section>
      <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
        <div className="border-border border-b px-5 py-4">
          <h2 className="font-semibold">Informations du mouvement</h2>
        </div>
        <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
          <Field label="Compte" value={`${account.provider} · ${account.name}`} />
          <Field label="Référence masquée" value={account.maskedReference ?? 'Non renseignée'} />
          <Field label="Identifiant source" value={transaction.externalId ?? 'Saisie manuelle'} />
          <Field label="Devise" value={transaction.currency} />
        </div>
      </section>
      <section className="border-border bg-card text-card-foreground rounded-xl border shadow-sm">
        <div className="border-border border-b px-5 py-4">
          <h2 className="font-semibold">Rapprochement comptable</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Association du mouvement avec une écriture comptable validée.
          </p>
        </div>
        <div className="p-5">
          {transaction.accountingEntryId && transaction.accountingEntryNumber ? (
            <Link
              href={`${paths.accountingEntries}/${transaction.accountingEntryId}`}
              className="border-border hover:bg-accent flex items-center gap-3 rounded-lg border p-4"
            >
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-4" />
              </span>
              <span className="flex-1">
                <span className="block text-sm font-medium">
                  {transaction.accountingEntryNumber}
                </span>
                <span className="text-muted-foreground mt-1 block text-xs">
                  Écriture associée · montant et date concordants dans l’aperçu
                </span>
              </span>
              <ArrowRight className="text-muted-foreground size-4" />
            </Link>
          ) : (
            <div className="flex items-start gap-3 rounded-lg border border-amber-500/25 bg-amber-500/5 p-4">
              <CircleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-medium">Aucune écriture comptable associée</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  Ce mouvement reste à rapprocher. Les actions de rapprochement ne sont pas
                  persistées dans cette démo.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
      {batch && (
        <section className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <FileDown className="text-primary size-4" />
            <h2 className="font-semibold">Lot d’import d’origine</h2>
          </div>
          <p className="mt-2 text-sm font-medium">
            {batch.reference} · {batch.filename}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            Import du {formatLongDate(batch.createdAt.slice(0, 10))} · {batch.acceptedRows} lignes
            acceptées, {batch.rejectedRows} rejetée, {batch.duplicateRows} doublon
          </p>
        </section>
      )}
      <p className="text-muted-foreground text-center text-xs">
        Donnée de démonstration · aucune opération bancaire réelle
      </p>
    </main>
  );
}

export function DemoImportBatchesPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.treasury}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Trésorerie
        </Link>
        <span>/</span>
        <span>Imports</span>
      </div>
      <header>
        <p className="text-primary text-sm font-medium">IMPORTS DE RELEVÉS</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Lots d’import</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Suivez la validation et l’application des lignes importées.
        </p>
      </header>
      <section className="space-y-3">
        {demoImportBatches.map((batch) => {
          const account = demoFinancialAccounts.find((item) => item.id === batch.accountId)!;
          return (
            <Link
              key={batch.id}
              href={`${paths.treasury}/import-batches/${batch.id}`}
              className="border-border bg-card text-card-foreground hover:border-primary/40 flex flex-wrap items-center gap-4 rounded-xl border p-5 shadow-sm transition-colors"
            >
              <span className="bg-primary/8 text-primary inline-flex size-10 items-center justify-center rounded-lg">
                <FileDown className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {batch.reference} · {batch.filename}
                </span>
                <span className="text-muted-foreground mt-1 block text-xs">
                  {account.provider} · Importé le {formatLongDate(batch.createdAt.slice(0, 10))}
                </span>
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${batch.status === 'applied' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : batch.status === 'failed' ? 'bg-red-500/10 text-red-700 dark:text-red-400' : 'bg-blue-500/10 text-blue-700 dark:text-blue-400'}`}
              >
                {batch.status === 'applied'
                  ? 'Appliqué'
                  : batch.status === 'validated'
                    ? 'Validé'
                    : 'Échec'}
              </span>
              <ArrowRight className="text-muted-foreground size-4" />
            </Link>
          );
        })}
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Lots et fichiers fictifs de démonstration
      </p>
    </main>
  );
}

export function DemoImportBatchDetail({
  batchId,
  organizationId,
}: {
  batchId: string;
  organizationId: string;
}) {
  const paths = orgPaths(organizationId);
  const batch = demoImportBatches.find((item) => item.id === batchId);
  if (!batch) return null;
  const account = demoFinancialAccounts.find((item) => item.id === batch.accountId)!;
  const batchTransactions = demoAccountTransactions.filter(
    (item) => item.importBatchId === batch.id,
  );
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={`${paths.treasury}/import-batches`}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Lots d’import
        </Link>
        <span>/</span>
        <span>{batch.reference}</span>
      </div>
      <header>
        <p className="text-primary text-sm font-medium">LOT D’IMPORT DE RELEVÉ</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          {batch.reference}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">{batch.filename}</p>
      </header>
      <section className="grid gap-4 sm:grid-cols-4">
        <Metric label="Lignes du fichier" value={String(batch.totalRows)} />
        <Metric label="Acceptées" value={String(batch.acceptedRows)} />
        <Metric label="Rejetées" value={String(batch.rejectedRows)} />
        <Metric label="Doublons" value={String(batch.duplicateRows)} />
      </section>
      <section className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Landmark className="text-primary size-4" />
          <h2 className="font-semibold">Compte concerné</h2>
        </div>
        <p className="mt-2 text-sm">
          {account.provider} · {account.name} · {account.maskedReference ?? ''}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          Lot{' '}
          {batch.status === 'applied'
            ? 'appliqué'
            : batch.status === 'validated'
              ? 'validé, en attente d’application'
              : 'en échec'}{' '}
          · Importé le {formatLongDate(batch.createdAt.slice(0, 10))}
        </p>
      </section>
      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border border-b px-5 py-4">
          <h2 className="font-semibold">Mouvements créés par le lot</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Les lignes rejetées et doublons ne créent pas de mouvement.
          </p>
        </div>
        {batchTransactions.length ? (
          <div className="divide-border divide-y">
            {batchTransactions.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                organizationId={organizationId}
              />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground p-5 text-sm">
            Aucun mouvement créé dans ce lot de démonstration.
          </p>
        )}
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Détails d’import fictifs · aucun fichier n’a été lu ou appliqué
      </p>
    </main>
  );
}

function AccountCard({
  account,
  organizationId,
}: {
  account: DemoFinancialAccount;
  organizationId: string;
}) {
  const Icon = accountIcons[account.kind];
  const balance = getFinancialAccountBalance(account.id);
  const unmatched = getAccountTransactions(account.id).filter(
    (item) => item.matchStatus === 'unmatched',
  ).length;
  const paths = orgPaths(organizationId);
  return (
    <Link
      href={`${paths.financialAccounts}/${account.id}`}
      className="border-border bg-card text-card-foreground hover:border-primary/40 hover:bg-accent/30 group rounded-xl border p-5 shadow-sm transition-colors"
    >
      <div className="flex items-start justify-between">
        <span className="bg-primary/8 text-primary inline-flex size-10 items-center justify-center rounded-lg">
          <Icon className="size-5" />
        </span>
        <ArrowRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5" />
      </div>
      <p className="mt-4 text-sm font-medium">{account.name}</p>
      <p className="text-muted-foreground mt-1 text-xs">
        {account.provider} {account.maskedReference ? `· ${account.maskedReference}` : ''}
      </p>
      <p className="mt-4 text-2xl font-semibold tabular-nums">
        {formatTreasuryMoney(balance, account.currency)}
      </p>
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Solde courant</span>
        {unmatched > 0 ? (
          <span className="font-medium text-amber-700 dark:text-amber-400">
            {unmatched} à rapprocher
          </span>
        ) : (
          <span className="font-medium text-emerald-700 dark:text-emerald-400">À jour</span>
        )}
      </div>
    </Link>
  );
}

function TransactionRow({
  transaction,
  organizationId,
}: {
  transaction: DemoAccountTransaction;
  organizationId: string;
}) {
  const account = demoFinancialAccounts.find((item) => item.id === transaction.accountId)!;
  const positive = transaction.amount > 0;
  return (
    <Link
      href={`${orgPaths(organizationId).treasury}/account-transactions/${transaction.id}`}
      className="hover:bg-muted/25 flex items-center gap-3 px-5 py-3.5 transition-colors"
    >
      <span
        className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${positive ? 'bg-emerald-500/10 text-emerald-600' : 'bg-muted text-muted-foreground'}`}
      >
        {positive ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{transaction.description}</span>
        <span className="text-muted-foreground mt-1 block truncate text-xs">
          {account.provider} · {formatShortDate(transaction.date)}
        </span>
      </span>
      <span
        className={`whitespace-nowrap text-sm font-semibold tabular-nums ${positive ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'}`}
      >
        {positive ? '+' : '−'}
        {formatTreasuryMoney(transaction.amount, transaction.currency)}
      </span>
    </Link>
  );
}

function TransactionTableRow({
  transaction,
  organizationId,
}: {
  transaction: DemoAccountTransaction;
  organizationId: string;
}) {
  const account = demoFinancialAccounts.find((item) => item.id === transaction.accountId)!;
  const color =
    transaction.matchStatus === 'matched'
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
      : transaction.matchStatus === 'unmatched'
        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
        : 'bg-muted text-muted-foreground';
  return (
    <tr className="hover:bg-muted/25 transition-colors">
      <td className="px-5 py-4">
        <Link
          href={`${orgPaths(organizationId).treasury}/account-transactions/${transaction.id}`}
          className="text-primary font-medium hover:underline"
        >
          {transaction.description}
        </Link>
        <span className="text-muted-foreground mt-1 block text-xs">
          {transaction.externalId ?? 'Saisie manuelle'}
        </span>
      </td>
      <td className="px-4 py-4">
        <span className="font-medium">{account.provider}</span>
        <span className="text-muted-foreground mt-1 block text-xs">{account.name}</span>
      </td>
      <td className="text-muted-foreground px-4 py-4">{formatShortDate(transaction.date)}</td>
      <td
        className={`px-4 py-4 text-right font-semibold tabular-nums ${transaction.amount > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'}`}
      >
        {transaction.amount > 0 ? '+' : '−'}
        {formatTreasuryMoney(transaction.amount, transaction.currency)}
      </td>
      <td className="text-muted-foreground px-4 py-4">{sourceLabels[transaction.source]}</td>
      <td className="px-5 py-4">
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${color}`}>
          {matchLabels[transaction.matchStatus]}
        </span>
      </td>
    </tr>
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
  tone?: 'neutral' | 'amber' | 'blue' | 'green';
}) {
  const tones = {
    neutral: 'bg-muted text-muted-foreground',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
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

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs font-medium">{label}</p>
      <p className="mt-1.5 text-sm font-medium">{value}</p>
    </div>
  );
}

function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Africa/Douala',
  }).format(new Date(`${value}T12:00:00`));
}

function formatLongDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Douala',
  }).format(new Date(`${value}T12:00:00`));
}
