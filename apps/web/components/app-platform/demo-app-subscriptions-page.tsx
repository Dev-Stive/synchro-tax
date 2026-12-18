'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  PackageCheck,
  Search,
  ShieldAlert,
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
  demoApps,
  getDemoAppSubscriptionsSnapshot,
  getServerDemoAppSubscriptionsSnapshot,
  subscribeToDemoAppSubscriptions,
  type DemoAppSubscription,
} from '@/features/integrations/demo-marketplace-data';
import { orgPaths } from '@/lib/constants/routes';

type SubscriptionFilter = 'all' | DemoAppSubscription['subscriptionStatus'];
const today = new Date();
const todayKey = today.toISOString().slice(0, 10);
const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const displayDate = (date: string | null) =>
  date ? dateFormatter.format(new Date(`${date}T12:00:00Z`)) : 'Non définie';
const displayMoney = (
  amount: number,
  currency = 'XAF',
  interval: 'monthly' | 'annual' = 'monthly',
) =>
  amount === 0
    ? 'Gratuit'
    : `${new Intl.NumberFormat('fr-FR').format(amount)} ${currency} / ${interval === 'monthly' ? 'mois' : 'an'}`;

const subscriptionLabels: Record<DemoAppSubscription['subscriptionStatus'], string> = {
  pending: 'En attente',
  active: 'Actif',
  cancelled: 'Annulé',
  expired: 'Expiré',
};
const installationLabels: Record<DemoAppSubscription['installationStatus'], string> = {
  pending: 'Installation en attente',
  active: 'Installée',
  suspended: 'Suspendue',
  uninstalled: 'Désinstallée',
};

function daysUntil(date: string | null) {
  if (!date) return null;
  return Math.ceil(
    (new Date(`${date}T12:00:00Z`).getTime() - new Date(`${todayKey}T12:00:00Z`).getTime()) /
      86_400_000,
  );
}

export function DemoAppSubscriptionsPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const subscriptions = useSyncExternalStore(
    subscribeToDemoAppSubscriptions,
    getDemoAppSubscriptionsSnapshot,
    getServerDemoAppSubscriptionsSnapshot,
  );
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SubscriptionFilter>('all');
  const [selected, setSelected] = useState<DemoAppSubscription | null>(null);

  const joined = useMemo(
    () =>
      subscriptions
        .map((subscription) => ({
          subscription,
          app: demoApps.find((entry) => entry.id === subscription.appId),
        }))
        .filter(
          (entry): entry is { subscription: DemoAppSubscription; app: (typeof demoApps)[number] } =>
            Boolean(entry.app),
        ),
    [subscriptions],
  );
  const filtered = joined
    .filter(({ subscription, app }) => {
      const term = search.trim().toLocaleLowerCase('fr');
      const matchesQuery =
        !term ||
        `${app.name} ${app.developerName} ${app.categoryLabel} ${subscription.planName}`
          .toLocaleLowerCase('fr')
          .includes(term);
      return matchesQuery && (filter === 'all' || subscription.subscriptionStatus === filter);
    })
    .sort((first, second) =>
      (second.subscription.startedAt ?? '').localeCompare(first.subscription.startedAt ?? ''),
    );

  const activeCount = subscriptions.filter(
    (subscription) => subscription.subscriptionStatus === 'active',
  ).length;
  const pendingCount = subscriptions.filter(
    (subscription) =>
      subscription.subscriptionStatus === 'pending' ||
      subscription.installationStatus === 'pending',
  ).length;
  const upcomingCount = subscriptions.filter((subscription) => {
    const remaining = daysUntil(subscription.currentPeriodEnd);
    return (
      subscription.subscriptionStatus === 'active' &&
      remaining !== null &&
      remaining >= 0 &&
      remaining <= 14
    );
  }).length;
  const monthlyCost = subscriptions
    .filter(
      (subscription) =>
        subscription.subscriptionStatus === 'active' && subscription.billingInterval === 'monthly',
    )
    .reduce((sum, subscription) => sum + subscription.amount, 0);

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <Link href={paths.dashboard} className="hover:text-foreground">
            Tableau de bord
          </Link>
          <span>/</span>
          <Link href={paths.integrations} className="hover:text-foreground">
            Boutique SaaS
          </Link>
          <span>/</span>
          <span>Mes applications</span>
        </div>
        <Link
          href={paths.integrations}
          className="border-border bg-card hover:bg-accent inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium"
        >
          Découvrir la boutique
          <ExternalLink className="size-4" />
        </Link>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-primary text-sm font-medium uppercase tracking-wide">
            ESPACE APPLICATIONS
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Mes applications SaaS
          </h1>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            Retrouvez les applications souscrites, leur installation et les dates de leur période en
            cours.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          <span className="size-2 rounded-full bg-amber-500" />
          Démonstration locale
        </span>
      </header>

      <section
        aria-label="Résumé des abonnements"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Summary
          label="Abonnements actifs"
          value={String(activeCount)}
          detail="Applications en service"
          icon={CheckCircle2}
          tone="green"
        />
        <Summary
          label="À confirmer"
          value={String(pendingCount)}
          detail="Souscription ou installation"
          icon={Clock3}
          tone="amber"
        />
        <Summary
          label="Fin de période proche"
          value={String(upcomingCount)}
          detail="Dans les 14 jours"
          icon={CalendarClock}
          tone="violet"
        />
        <Summary
          label="Offres mensuelles actives"
          value={displayMoney(monthlyCost)}
          detail="Somme indicative des plans mensuels"
          icon={CreditCard}
        />
      </section>

      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-semibold">Abonnements de l’organisation</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Offre choisie, état de connexion et fin de période actuelle.
            </p>
          </div>
          <span className="border-border text-muted-foreground rounded-md border px-2.5 py-1 text-xs">
            {filtered.length} application{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="border-border bg-muted/20 flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
          <label className="relative min-w-52 flex-1">
            <span className="sr-only">Rechercher une application souscrite</span>
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher une application, une offre…"
              className="border-border bg-background focus:border-primary h-10 w-full rounded-lg border pl-9 pr-3 text-sm outline-none"
            />
          </label>
          <div
            className="bg-muted/70 flex gap-1 overflow-x-auto rounded-lg p-1"
            role="group"
            aria-label="Filtrer par statut"
          >
            {(['all', 'active', 'pending', 'cancelled', 'expired'] as const).map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={filter === status}
                onClick={() => setFilter(status)}
                className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition ${filter === status ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {status === 'all' ? 'Toutes' : subscriptionLabels[status]}
              </button>
            ))}
          </div>
        </div>
        {filtered.length ? (
          <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map(({ subscription, app }) => (
              <SubscriptionCard
                key={subscription.id}
                subscription={subscription}
                app={app}
                onOpen={() => setSelected(subscription)}
              />
            ))}
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <PackageCheck className="text-muted-foreground mx-auto size-8" />
            <h3 className="mt-3 font-semibold">Aucune application dans cette vue</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              Essayez un autre filtre ou explorez la boutique SaaS.
            </p>
            <Button
              variant="outline"
              render={<Link href={paths.integrations} />}
              className="mt-4 gap-2"
            >
              Parcourir la boutique
              <ArrowRight className="size-4" />
            </Button>
          </div>
        )}
        <div className="border-border text-muted-foreground flex items-start gap-2 border-t px-5 py-3 text-xs">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
          <p>
            Les dates, tarifs, références et états affichés sont fictifs. Ils illustrent
            `app_installations`, `app_plans` et `app_subscriptions`; aucun renouvellement,
            prélèvement ou appel éditeur n’est effectué.
          </p>
        </div>
      </section>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          {selected && (
            <SubscriptionDetails
              subscription={selected}
              app={demoApps.find((entry) => entry.id === selected.appId)!}
              onClose={() => setSelected(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function SubscriptionCard({
  subscription,
  app,
  onOpen,
}: {
  subscription: DemoAppSubscription;
  app: (typeof demoApps)[number];
  onOpen: () => void;
}) {
  const Icon = app.icon;
  const remaining = daysUntil(subscription.currentPeriodEnd);
  const statusTone =
    subscription.subscriptionStatus === 'active'
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
      : subscription.subscriptionStatus === 'pending'
        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
        : 'bg-muted text-muted-foreground';
  return (
    <article className="border-border bg-card shadow-2xs flex h-full flex-col rounded-xl border p-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="bg-secondary text-secondary-foreground inline-flex size-11 shrink-0 items-center justify-center rounded-xl">
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-semibold">{app.name}</h3>
            <p className="text-muted-foreground mt-0.5 text-xs">{app.developerName}</p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${statusTone}`}>
          {subscriptionLabels[subscription.subscriptionStatus]}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]">
          <PackageCheck className="size-3.5" />
          {installationLabels[subscription.installationStatus]}
        </span>
        <span className="bg-muted text-muted-foreground rounded-full px-2.5 py-1 text-[11px]">
          v{subscription.version}
        </span>
      </div>
      <div className="bg-muted/35 mt-4 space-y-2 rounded-lg p-3.5">
        <InfoLine label="Offre" value={subscription.planName} />
        <InfoLine
          label="Tarif"
          value={displayMoney(
            subscription.amount,
            subscription.currency,
            subscription.billingInterval,
          )}
        />
        <InfoLine label="Début" value={displayDate(subscription.startedAt)} />
      </div>
      <div className="border-border mt-3 flex items-start justify-between gap-3 rounded-lg border px-3.5 py-3">
        <div>
          <p className="text-muted-foreground text-[11px]">Fin de période actuelle</p>
          <p className="mt-1 text-sm font-medium">{displayDate(subscription.currentPeriodEnd)}</p>
        </div>
        <span
          className={`mt-1 whitespace-nowrap text-xs font-medium ${remaining !== null && remaining >= 0 && remaining <= 14 ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`}
        >
          {remaining === null ? '—' : remaining < 0 ? 'Période passée' : `${remaining} j restants`}
        </span>
      </div>
      <div className="mt-auto pt-4">
        <Button type="button" onClick={onOpen} variant="outline" className="w-full gap-2">
          Voir les détails
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </article>
  );
}

function SubscriptionDetails({
  subscription,
  app,
  onClose,
}: {
  subscription: DemoAppSubscription;
  app: (typeof demoApps)[number];
  onClose: () => void;
}) {
  const Icon = app.icon;
  return (
    <>
      <DialogHeader>
        <div className="flex items-start gap-3">
          <span className="bg-secondary text-secondary-foreground inline-flex size-12 shrink-0 items-center justify-center rounded-xl">
            <Icon className="size-6" />
          </span>
          <div>
            <DialogTitle>{app.name}</DialogTitle>
            <DialogDescription>
              {app.developerName} · version {subscription.version}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2">
        <Detail
          label="Abonnement"
          value={subscriptionLabels[subscription.subscriptionStatus]}
          icon={BadgeCheck}
        />
        <Detail
          label="Installation"
          value={installationLabels[subscription.installationStatus]}
          icon={PackageCheck}
        />
        <Detail label="Offre choisie" value={subscription.planName} icon={CreditCard} />
        <Detail
          label="Prix indicatif"
          value={displayMoney(
            subscription.amount,
            subscription.currency,
            subscription.billingInterval,
          )}
          icon={CreditCard}
        />
        <Detail
          label="Début de l’abonnement"
          value={displayDate(subscription.startedAt)}
          icon={CalendarDays}
        />
        <Detail
          label="Fin de période actuelle"
          value={displayDate(subscription.currentPeriodEnd)}
          icon={CalendarClock}
        />
        <Detail
          label="Fin de l’essai"
          value={displayDate(subscription.trialEndsAt)}
          icon={Clock3}
        />
        <Detail label="Annulé le" value={displayDate(subscription.cancelledAt)} icon={X} />
        <Detail
          label="Référence de facturation"
          value={subscription.billingReference ?? 'Aucune'}
          icon={CreditCard}
        />
      </div>
      <section className="border-border rounded-xl border">
        <div className="border-border border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Autorisations de démonstration</h3>
        </div>
        <div className="flex flex-wrap gap-2 p-4">
          {subscription.grantedScopes.length ? (
            subscription.grantedScopes.map((scope) => (
              <code key={scope} className="bg-muted rounded-md px-2 py-1 text-xs">
                {scope}
              </code>
            ))
          ) : (
            <p className="text-muted-foreground text-sm">
              Aucune autorisation accordée pour le moment.
            </p>
          )}
        </div>
      </section>
      <p className="text-muted-foreground rounded-lg bg-amber-500/5 p-3 text-xs leading-relaxed">
        Cet aperçu ne modifie pas la formule chez un éditeur. Les références et échéances sont des
        données de démonstration.
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Fermer
        </Button>
      </DialogFooter>
    </>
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
  icon: typeof CheckCircle2;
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

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function Detail({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof CheckCircle2;
}) {
  return (
    <article className="border-border rounded-xl border p-3.5">
      <div className="text-muted-foreground flex items-center gap-2">
        <Icon className="size-4" />
        <span className="text-xs">{label}</span>
      </div>
      <p className="mt-1.5 break-all text-sm font-medium">{value}</p>
    </article>
  );
}
