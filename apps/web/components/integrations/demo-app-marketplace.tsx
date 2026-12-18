'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  CircleHelp,
  PlugZap,
  Search,
  ShieldCheck,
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
  addDemoAppSubscription,
  demoAppCategories,
  demoApps,
  getDemoAppSubscriptionsSnapshot,
  getServerDemoAppSubscriptionsSnapshot,
  subscribeToDemoAppSubscriptions,
  type DemoApp,
  type DemoAppCategory,
} from '@/features/integrations/demo-marketplace-data';
import { orgPaths } from '@/lib/constants/routes';

type BillingSort = 'recommended' | 'price-asc' | 'price-desc';
const currency = (amount: number) =>
  amount === 0 ? 'Gratuit' : `${new Intl.NumberFormat('fr-FR').format(amount)} XAF`;

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr');
}

export function DemoAppMarketplace({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | DemoAppCategory>('all');
  const [sort, setSort] = useState<BillingSort>('recommended');
  const subscriptions = useSyncExternalStore(
    subscribeToDemoAppSubscriptions,
    getDemoAppSubscriptionsSnapshot,
    getServerDemoAppSubscriptionsSnapshot,
  );
  const [selectedApp, setSelectedApp] = useState<DemoApp | null>(null);
  const [notice, setNotice] = useState('');

  const visibleApps = useMemo(() => {
    const term = normalize(query.trim());
    const filtered = demoApps.filter((app) => {
      const matchesCategory = category === 'all' || app.category === category;
      const matchesSearch =
        !term ||
        normalize(
          `${app.name} ${app.developerName} ${app.summary} ${app.categoryLabel} ${app.features.join(' ')}`,
        ).includes(term);
      return matchesCategory && matchesSearch;
    });
    if (sort === 'price-asc')
      return [...filtered].sort((first, second) => first.price - second.price);
    if (sort === 'price-desc')
      return [...filtered].sort((first, second) => second.price - first.price);
    return filtered;
  }, [category, query, sort]);

  function subscribe(app: DemoApp) {
    if (
      subscriptions.some(
        (subscription) =>
          subscription.appId === app.id && subscription.subscriptionStatus === 'active',
      )
    )
      return;
    const startedAt = new Date();
    const currentPeriodEnd = new Date(startedAt);
    currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
    addDemoAppSubscription({
      id: crypto.randomUUID(),
      appId: app.id,
      planName: app.price === 0 ? 'Gratuit' : 'Mensuel',
      amount: app.price,
      currency: 'XAF',
      billingInterval: app.billingInterval,
      subscriptionStatus: 'active',
      installationStatus: 'active',
      version: app.version,
      startedAt: startedAt.toISOString().slice(0, 10),
      trialEndsAt: app.trialDays
        ? new Date(startedAt.getTime() + app.trialDays * 86_400_000).toISOString().slice(0, 10)
        : null,
      currentPeriodEnd: currentPeriodEnd.toISOString().slice(0, 10),
      cancelledAt: null,
      billingReference: app.price
        ? `DEMO-SUB-${startedAt.getFullYear()}-${String(Date.now()).slice(-5)}`
        : null,
      grantedScopes: [],
    });
    setNotice(`${app.name} a été ajouté à vos abonnements de démonstration.`);
    setSelectedApp(null);
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <Link href={paths.dashboard} className="hover:text-foreground">
            Tableau de bord
          </Link>
          <span>/</span>
          <span>Applications</span>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href={paths.appPlatform}
            className="text-primary text-sm font-medium hover:underline"
          >
            Mes applications
          </Link>
          <Link href="/marketplace" className="text-muted-foreground hover:text-foreground text-sm">
            Vitrine publique
          </Link>
        </div>
      </div>
      <section className="border-border from-primary/10 via-background to-secondary/30 shadow-xs relative overflow-hidden rounded-3xl border bg-gradient-to-br p-6 sm:p-9 lg:p-11">
        <div className="bg-primary/10 pointer-events-none absolute -right-16 -top-20 size-72 rounded-full blur-3xl" />
        <div className="relative max-w-4xl">
          <span className="bg-secondary text-secondary-foreground inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide">
            <PlugZap className="text-primary size-4" />
            Boutique d’applications GUC
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            Des outils pour accompagner votre organisation
          </h1>
          <p className="text-muted-foreground mt-3 max-w-3xl text-sm leading-relaxed sm:text-base">
            Découvrez des logiciels SaaS partenaires, comparez leurs offres et ajoutez ceux qui
            répondent à vos besoins.
          </p>
          <div className="border-border bg-card mt-7 max-w-4xl rounded-2xl border p-2 shadow-md">
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 px-3">
                <Search className="text-primary size-5 shrink-0" />
                <span className="sr-only">Rechercher une application</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  placeholder="Rechercher un logiciel, un besoin ou un éditeur…"
                  className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Effacer la recherche"
                    className="text-muted-foreground hover:bg-muted inline-flex size-8 items-center justify-center rounded-lg"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </label>
              <Button
                type="button"
                onClick={() =>
                  document.getElementById('apps-catalogue')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="min-h-11 gap-2 px-5"
              >
                Explorer le catalogue
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <MiniStat
          label="Applications au catalogue"
          value={String(demoApps.length)}
          icon={PlugZap}
        />
        <MiniStat
          label="Abonnements actifs"
          value={String(
            subscriptions.filter((item) => item.subscriptionStatus === 'active').length,
          )}
          icon={Check}
        />
        <MiniStat
          label="Offres gratuites"
          value={String(demoApps.filter((app) => app.price === 0).length)}
          icon={BadgeCheck}
        />
      </section>

      <section className="border-border bg-card shadow-2xs flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="bg-secondary text-secondary-foreground inline-flex size-10 shrink-0 items-center justify-center rounded-xl">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Choisissez en toute transparence</h2>
            <p className="text-muted-foreground mt-1 max-w-3xl text-xs leading-relaxed">
              Consultez les fonctions, l’éditeur et le tarif de chaque offre avant de souscrire. Les
              abonnements visibles ici sont fictifs; aucun paiement ni connexion externe n’est
              déclenché.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          <span className="size-2 rounded-full bg-amber-500" />
          Catalogue de démonstration
        </span>
      </section>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300"
        >
          <span className="inline-flex items-center gap-2">
            <Check className="size-4" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Fermer le message"
            className="rounded p-1 hover:bg-emerald-500/10"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <section id="apps-catalogue" className="scroll-mt-24 space-y-5 pt-2">
        <div className="border-border flex flex-col gap-4 border-b pb-4 xl:flex-row xl:items-center xl:justify-between">
          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="group"
            aria-label="Catégories d’applications"
          >
            {demoAppCategories.map((item) => {
              const active = category === item.id;
              const count =
                item.id === 'all'
                  ? demoApps.length
                  : demoApps.filter((app) => app.category === item.id).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(item.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${active ? 'bg-primary text-primary-foreground shadow-xs' : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                >
                  {item.label} <span className="opacity-75">({count})</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <p aria-live="polite" className="text-muted-foreground font-medium">
              {visibleApps.length} offre{visibleApps.length === 1 ? '' : 's'} affichée
              {visibleApps.length === 1 ? '' : 's'}
            </p>
            <label className="text-muted-foreground inline-flex items-center gap-2">
              Trier :{' '}
              <span className="relative">
                <select
                  value={sort}
                  onChange={(event) => setSort(event.currentTarget.value as BillingSort)}
                  className="border-border bg-card text-foreground focus:border-primary min-h-9 appearance-none rounded-lg border py-1 pl-3 pr-8 text-xs font-semibold outline-none"
                >
                  <option value="recommended">Recommandées</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                </select>
                <ChevronDown className="text-muted-foreground pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2" />
              </span>
            </label>
          </div>
        </div>
        {visibleApps.length ? (
          <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {visibleApps.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                subscribed={subscriptions.some(
                  (subscription) =>
                    subscription.appId === app.id && subscription.subscriptionStatus === 'active',
                )}
                onSelect={() => setSelectedApp(app)}
              />
            ))}
          </div>
        ) : (
          <div className="border-border bg-card rounded-2xl border border-dashed px-5 py-16 text-center">
            <CircleHelp className="text-muted-foreground mx-auto size-8" />
            <h2 className="mt-3 font-semibold">Aucune application trouvée</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Changez le texte ou la catégorie choisie.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
              className="mt-4"
            >
              Réinitialiser
            </Button>
          </div>
        )}
      </section>

      <Dialog
        open={selectedApp !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedApp(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
          {selectedApp && (
            <AppDetails
              app={selectedApp}
              subscribed={subscriptions.some(
                (subscription) =>
                  subscription.appId === selectedApp.id &&
                  subscription.subscriptionStatus === 'active',
              )}
              onSubscribe={() => subscribe(selectedApp)}
              onClose={() => setSelectedApp(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <p className="text-muted-foreground pb-4 text-center text-xs">
        Fiches partenaires, tarifs et abonnements entièrement fictifs · aucune API, installation
        externe ou facturation réelle.
      </p>
    </main>
  );
}

function AppCard({
  app,
  subscribed,
  onSelect,
}: {
  app: DemoApp;
  subscribed: boolean;
  onSelect: () => void;
}) {
  const Icon = app.icon;
  return (
    <article
      className={`bg-card shadow-2xs flex h-full flex-col justify-between rounded-2xl border p-5 transition-all hover:shadow-md sm:p-6 ${app.featured ? 'border-primary/40 ring-primary/20 ring-1' : 'border-border'}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-secondary text-secondary-foreground inline-flex size-12 shrink-0 items-center justify-center rounded-xl">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-sm font-bold">{app.name}</h2>
                <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-[9px]">
                  v{app.version}
                </span>
              </div>
              <p className="text-primary mt-0.5 text-xs font-semibold">{app.categoryLabel}</p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${subscribed ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-secondary text-secondary-foreground'}`}
          >
            {subscribed ? 'Abonné' : app.badge}
          </span>
        </div>
        <p className="text-muted-foreground mt-4 min-h-10 text-xs leading-5">{app.summary}</p>
        <div className="border-border/70 bg-muted/30 mt-4 space-y-2 rounded-xl border p-3.5">
          {app.features.map((feature) => (
            <p key={feature} className="flex items-start gap-2 text-xs leading-4">
              <Check className="text-primary mt-0.5 size-3.5 shrink-0" />
              <span>{feature}</span>
            </p>
          ))}
        </div>
        <p className="text-muted-foreground mt-4 text-[11px]">Proposé par {app.developerName}</p>
      </div>
      <div className="border-border mt-5 border-t pt-4">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <span className="text-muted-foreground text-xs">Offre indicative</span>
          <span className="text-sm font-bold">
            {currency(app.price)}
            {app.price > 0 && (
              <span className="text-muted-foreground text-xs font-normal"> / mois</span>
            )}
          </span>
        </div>
        <Button
          type="button"
          onClick={onSelect}
          variant={app.featured ? 'default' : 'outline'}
          className="min-h-10 w-full gap-2"
        >
          {subscribed ? 'Gérer l’abonnement' : 'Découvrir l’offre'}
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </article>
  );
}

function AppDetails({
  app,
  subscribed,
  onSubscribe,
  onClose,
}: {
  app: DemoApp;
  subscribed: boolean;
  onSubscribe: () => void;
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
              {app.categoryLabel} · {app.developerName} · v{app.version}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>
      <p className="text-muted-foreground text-sm leading-relaxed">{app.description}</p>
      <section className="border-border rounded-xl border">
        <div className="border-border border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Fonctionnalités présentées</h3>
        </div>
        <ul className="space-y-2 p-4">
          {app.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm">
              <Check className="text-primary mt-0.5 size-4 shrink-0" />
              {feature}
            </li>
          ))}
        </ul>
      </section>
      <section className="bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <div>
          <p className="text-muted-foreground text-xs">
            Offre {app.billingInterval === 'monthly' ? 'mensuelle' : 'annuelle'} ·{' '}
            {app.trialDays ? `${app.trialDays} jours d’essai indicatif` : 'sans essai simulé'}
          </p>
          <p className="mt-1 text-xl font-bold">
            {currency(app.price)}
            {app.price > 0 && (
              <span className="text-muted-foreground text-sm font-normal"> / mois</span>
            )}
          </p>
        </div>
        <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-400">
          Tarif fictif
        </span>
      </section>
      <p className="text-muted-foreground text-xs leading-relaxed">
        La souscription ci-dessous met à jour uniquement cette démonstration. Aucun paiement,
        partage de données ou raccordement technique n’a lieu.
      </p>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Fermer
        </Button>
        <Button type="button" onClick={onSubscribe} disabled={subscribed} className="gap-2">
          {subscribed ? (
            <>
              <Check className="size-4" />
              Déjà abonné
            </>
          ) : (
            <>
              Souscrire à l’offre
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </DialogFooter>
    </>
  );
}

function MiniStat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof PlugZap;
}) {
  return (
    <article className="border-border bg-card shadow-2xs flex items-center gap-3 rounded-xl border p-4">
      <span className="bg-primary/10 text-primary inline-flex size-10 shrink-0 items-center justify-center rounded-lg">
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      </div>
    </article>
  );
}
