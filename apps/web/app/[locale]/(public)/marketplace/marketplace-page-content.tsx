'use client';

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  ChevronDown,
  CircleHelp,
  Cloud,
  Database,
  FileCheck2,
  Handshake,
  Landmark,
  PackageCheck,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Smartphone,
  Truck,
  Users,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { PublicSiteHeader } from '@/components/layout/public-site-header';
import { AppFooter } from '@/components/layout/app-footer';
import { cn } from '@workspace/ui/lib/utils';

type CategoryId = 'accounting' | 'stock' | 'sif' | 'payroll' | 'logistics' | 'crm';

type Product = {
  name: string;
  version: string;
  category: CategoryId;
  categoryLabel: string;
  badge: string;
  price: string;
  period: string;
  billing: string;
  setupFee?: string;
  description: string;
  eyebrow: string;
  features: { label: string; value: string }[];
  searchTerms: string;
  icon: LucideIcon;
  featured?: boolean;
};

const CATEGORIES: { id: 'all' | CategoryId; label: string }[] = [
  { id: 'all', label: 'Toutes les solutions' },
  { id: 'accounting', label: 'Comptabilité' },
  { id: 'stock', label: 'Stocks & Ventes' },
  { id: 'sif', label: 'Facturation SIF' },
  { id: 'payroll', label: 'Paie & RH' },
  { id: 'logistics', label: 'Logistique' },
  { id: 'crm', label: 'Relation client' },
];

const QUICK_FILTERS: { label: string; category: CategoryId }[] = [
  { label: 'Comptabilité SYSCOHADA', category: 'accounting' },
  { label: 'Facturation normalisée SIF', category: 'sif' },
  { label: 'Commerce & stocks', category: 'stock' },
  { label: 'Paie CNPS', category: 'payroll' },
];

const PRODUCTS: Product[] = [
  {
    name: 'NovaBooks Cloud ERP',
    version: 'v4.2.1',
    category: 'accounting',
    categoryLabel: 'Comptabilité & finance',
    badge: 'Certifié GUC',
    price: '45 000',
    period: '/mois',
    billing: 'Facturation annuelle',
    setupFee: 'Activation sous 48h',
    description:
      'Gestion comptable complète conforme au plan OHADA révisé, avec préparation des liasses DSF pour les entreprises.',
    eyebrow: 'Solution complète pour moyennes et grandes entreprises.',
    features: [
      { label: 'Format d’échange', value: 'API DGI directe' },
      { label: 'Plan comptable', value: 'SYSCOHADA révisé' },
      { label: 'Déclarations', value: 'DSF, TVA, Acomptes IS' },
    ],
    searchTerms: 'erp ohada dsf bilan grand livre liasse compta',
    icon: Database,
    featured: true,
  },
  {
    name: 'StockPilot Distribution',
    version: 'v3.0.4',
    category: 'stock',
    categoryLabel: 'Gestion commerciale & stocks',
    badge: 'Connecteur actif',
    price: '32 500',
    period: '/mois',
    billing: 'Facturation mensuelle',
    description:
      'Suivi des stocks multi-dépôts, inventaires tournants et génération de pièces commerciales raccordées à vos démarches.',
    eyebrow: 'Pensé pour les distributeurs et commerces de gros.',
    features: [
      { label: 'Format d’échange', value: 'Flux JSON sécurisé' },
      { label: 'Gestion', value: 'Multi-magasins' },
      { label: 'Inventaires', value: 'Valorisation automatique' },
    ],
    searchTerms: 'stocks inventaire entrepot approvisionnement distribution négoce',
    icon: Truck,
  },
  {
    name: 'SIF Express Facturation',
    version: 'v2.8.0',
    category: 'sif',
    categoryLabel: 'Facturation certifiée',
    badge: 'Vérification en continu',
    price: '18 000',
    period: '/mois',
    billing: 'Sans engagement',
    description:
      'Émission de factures avec QR code normalisé et mentions obligatoires pour sécuriser les droits à déduction de vos clients.',
    eyebrow: 'Recommandé pour les prestataires de services et TPE.',
    features: [
      { label: 'Format d’échange', value: 'QR code certifié SIF' },
      { label: 'Mentions', value: 'NIU, régime, TVA' },
      { label: 'Envois', value: 'Factures par e-mail et PDF' },
    ],
    searchTerms: 'facture sif qr code normalisation tva mentions legales prestation',
    icon: Receipt,
    featured: true,
  },
  {
    name: 'PaieCameroun RH',
    version: 'v5.1.0',
    category: 'payroll',
    categoryLabel: 'Paie & ressources humaines',
    badge: 'Connecteur actif',
    price: '28 000',
    period: '/mois',
    billing: 'Par tranche de salariés',
    description:
      'Bulletins de paie conformes à la réglementation du travail, calcul des cotisations CNPS et récapitulatif fiscal DIPE.',
    eyebrow: 'Conçu pour les gestionnaires RH et cabinets comptables.',
    features: [
      { label: 'Format d’échange', value: 'Export DIPE homologué' },
      { label: 'Cotisations', value: 'CNPS, IRPP, CAC' },
      { label: 'Livre de paie', value: 'Génération automatique' },
    ],
    searchTerms: 'paie salaires dipe cnps irpp rh personnel bulletins',
    icon: Users,
  },
  {
    name: 'ComptaCEMAC Mobile',
    version: 'v1.9.2',
    category: 'accounting',
    categoryLabel: 'Comptabilité simplifiée',
    badge: 'Connecteur actif',
    price: '12 500',
    period: '/mois',
    billing: 'Facturation trimestrielle',
    description:
      'Application mobile pour enregistrer vos recettes, dépenses et justifier simplement vos opérations auprès de votre conseil.',
    eyebrow: 'Idéal pour les indépendants et commerçants de proximité.',
    features: [
      { label: 'Format d’échange', value: 'Synchronisation mobile' },
      { label: 'Justificatifs', value: 'Numérisation des reçus' },
      { label: 'Rapports', value: 'Synthèse de trésorerie' },
    ],
    searchTerms: 'mobile tpe indépendant commerçant recettes dépenses caisse',
    icon: Smartphone,
  },
  {
    name: 'LogiTransit CEMAC',
    version: 'v3.4.0',
    category: 'logistics',
    categoryLabel: 'Transport & logistique',
    badge: 'En cours d’évaluation',
    price: '55 000',
    period: '/mois',
    billing: 'Facturation annuelle',
    description:
      'Gestion des ordres de transport, lettres de voiture et déclarations liées aux flux de marchandises transfrontaliers.',
    eyebrow: 'Adapté aux transporteurs et transitaires en zone CEMAC.',
    features: [
      { label: 'Format d’échange', value: 'Passerelle douanière' },
      { label: 'Traçabilité', value: 'Suivi des expéditions' },
      { label: 'Documents', value: 'Bordereaux de livraison' },
    ],
    searchTerms: 'transport transit douane logistique cemac fret livraison',
    icon: PackageCheck,
  },
  {
    name: 'ClientConnect CRM',
    version: 'v2.1.3',
    category: 'crm',
    categoryLabel: 'Relation client & devis',
    badge: 'Connecteur actif',
    price: '22 000',
    period: '/mois',
    billing: 'Par utilisateur',
    description:
      'Gestion des prospects, devis et commandes, avec conversion en factures certifiées SIF en un clic.',
    eyebrow: 'Pour les équipes commerciales et de service client.',
    features: [
      { label: 'Format d’échange', value: 'Liaison directe devis-facture' },
      { label: 'Suivi', value: 'Pipeline commercial' },
      { label: 'Relances', value: 'Automatisées' },
    ],
    searchTerms: 'crm clients devis ventes prospection relances commandes',
    icon: BriefcaseBusiness,
  },
  {
    name: 'POS Express Caisse',
    version: 'v1.4.0',
    category: 'sif',
    categoryLabel: 'Point de vente & caisse',
    badge: 'Connecteur actif',
    price: '15 000',
    period: '/mois',
    billing: 'Sans engagement',
    description:
      'Logiciel de caisse pour commerces et restaurants avec impression directe du ticket normalisé SIF-DGI.',
    eyebrow: 'Solution tactile pour points de vente et commerces de détail.',
    features: [
      { label: 'Format d’échange', value: 'Ticket avec QR code SIF' },
      { label: 'Matériel', value: 'Compatible imprimantes thermiques' },
      { label: 'Clôture', value: 'Z de caisse journalier' },
    ],
    searchTerms: 'caisse pos point de vente ticket restaurant commerce magasin',
    icon: ShoppingBasket,
  },
];

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: 'Formats conformes',
    description:
      'Les solutions présentées intègrent les standards attendus pour faciliter vos démarches administratives.',
  },
  {
    icon: Database,
    title: 'Pratiques et sécurité',
    description:
      'Vérifiez les pratiques de sécurité et les conditions de traitement des données auprès de l’éditeur.',
  },
  {
    icon: Handshake,
    title: 'Accompagnement éditeur',
    description:
      'Les coordonnées et l’accompagnement proposés sont à confirmer auprès de chaque fournisseur.',
  },
];

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr');
}

function MarketplaceCard({
  product,
  onSelect,
}: {
  product: Product;
  onSelect: (product: Product) => void;
}) {
  const Icon = product.icon;
  return (
    <article
      className={cn(
        'bg-card shadow-2xs flex h-full flex-col justify-between rounded-2xl border p-5 transition-all hover:shadow-md sm:p-6',
        product.featured ? 'border-primary/40 ring-primary/20 ring-1' : 'border-border',
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-secondary text-secondary-foreground shadow-2xs flex size-11 shrink-0 items-center justify-center rounded-xl">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-foreground text-sm font-bold">{product.name}</h3>
                <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-[9px] font-medium">
                  {product.version}
                </span>
              </div>
              <p className="text-primary mt-0.5 text-xs font-semibold">{product.categoryLabel}</p>
            </div>
          </div>
          <span className="bg-secondary text-secondary-foreground shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold">
            {product.badge}
          </span>
        </div>

        <div className="mt-4">
          <span className="bg-muted/60 text-muted-foreground inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-medium">
            <BadgeCheck className="text-primary size-3.5" aria-hidden="true" />
            Présentation de démonstration
          </span>
          <p className="text-muted-foreground mt-3 min-h-[3rem] text-xs leading-5">
            {product.description}
          </p>
        </div>

        <dl className="border-border/70 bg-muted/30 mt-4 space-y-2 rounded-xl border p-3.5">
          {product.features.map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-3 text-xs leading-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-foreground text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="border-border mt-5 border-t pt-4">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-muted-foreground text-xs">Tarif indicatif</span>
          <span className="text-foreground text-sm font-bold">
            {product.price}{' '}
            <span className="text-muted-foreground text-xs font-normal">FCFA{product.period}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => onSelect(product)}
          className={cn(
            'shadow-2xs inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all',
            product.featured
              ? 'bg-primary text-primary-foreground hover:bg-primary/90'
              : 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
          )}
        >
          Découvrir la solution <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

function ProductDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const Icon = product.icon;
  return (
    <div
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-150"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-dialog-title"
        className="border-border bg-card w-full max-w-lg rounded-3xl border p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="bg-secondary text-secondary-foreground shadow-2xs flex size-11 items-center justify-center rounded-xl">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="product-dialog-title" className="text-foreground text-base font-bold">
                {product.name}
              </h2>
              <p className="text-primary text-xs font-medium">{product.categoryLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="text-muted-foreground hover:bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-muted-foreground mt-4 text-sm leading-relaxed">{product.eyebrow}</p>
        <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3.5 text-xs leading-5 text-amber-700 dark:text-amber-400">
          Cette fiche et son tarif sont des données de démonstration. La souscription et
          l’interconnexion ne sont pas activées depuis cette vitrine.
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="border-border text-foreground hover:bg-muted min-h-10 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors"
          >
            Fermer
          </button>
          <Link
            href="/register"
            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition-all"
          >
            Créer un compte GUC <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function MarketplacePageContent() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | CategoryId>('all');
  const [sort, setSort] = useState('popular');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const visibleProducts = useMemo(() => {
    const search = normalize(query.trim());
    const filtered = PRODUCTS.filter((product) => {
      const matchesCategory = category === 'all' || product.category === category;
      const matchesSearch =
        !search ||
        normalize(
          `${product.name} ${product.categoryLabel} ${product.description} ${product.searchTerms} ${product.features.map((feature) => `${feature.label} ${feature.value}`).join(' ')}`,
        ).includes(search);
      return matchesCategory && matchesSearch;
    });

    if (sort === 'price-asc') {
      return [...filtered].sort(
        (a, b) => Number(a.price.replace(/\s/g, '')) - Number(b.price.replace(/\s/g, '')),
      );
    }
    if (sort === 'price-desc') {
      return [...filtered].sort(
        (a, b) => Number(b.price.replace(/\s/g, '')) - Number(a.price.replace(/\s/g, '')),
      );
    }
    return filtered;
  }, [category, query, sort]);

  function applyQuickFilter(nextCategory: CategoryId) {
    setCategory(nextCategory);
    document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col transition-colors">
      <PublicSiteHeader currentPath="/marketplace" />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 md:px-8">
        {/* Fil d'Ariane & Badges */}
        <div className="flex flex-col justify-between gap-3 pb-4 lg:flex-row lg:items-center">
          <nav
            aria-label="Fil d’Ariane"
            className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs"
          >
            <Link href="/" className="hover:text-primary transition-colors">
              Accueil
            </Link>
            <span aria-hidden="true" className="text-border">
              /
            </span>
            <span className="text-foreground font-semibold" aria-current="page">
              Marketplace SaaS intégrée
            </span>
            <span className="bg-secondary text-secondary-foreground rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
              Aperçus de démonstration
            </span>
          </nav>
          <div className="flex flex-wrap gap-2">
            <span className="bg-secondary text-secondary-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
              <BadgeCheck className="text-primary size-3.5" aria-hidden="true" />
              Fiches illustratives
            </span>
            <span className="border-border bg-card text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium">
              <PackageCheck className="text-primary size-3.5" aria-hidden="true" />
              Offres partenaires
            </span>
          </div>
        </div>

        {/* Hero Banner avec Recherche */}
        <section className="border-border from-primary/10 via-background to-secondary/30 shadow-xs relative my-2 overflow-hidden rounded-3xl border bg-gradient-to-br p-6 sm:p-10 lg:p-12">
          <div className="bg-primary/10 pointer-events-none absolute -right-20 -top-20 size-80 rounded-full blur-3xl" />
          <div className="bg-primary/5 pointer-events-none absolute -bottom-24 right-1/4 size-72 rounded-full blur-2xl" />
          <div className="relative max-w-4xl">
            <span className="bg-secondary text-secondary-foreground shadow-2xs inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider">
              <Workflow className="text-primary size-3.5" aria-hidden="true" />
              Écosystème logiciel GUC
            </span>
            <h1 className="text-foreground mt-4 max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl md:text-5xl">
              Découvrez des logiciels pour piloter et développer votre activité
            </h1>
            <p className="text-muted-foreground mt-3.5 max-w-3xl text-sm leading-relaxed sm:text-base">
              Parcourez des exemples de solutions de comptabilité, facturation, paie, gestion de
              stocks et logistique compatibles avec les passerelles du Guichet Unique.
            </p>

            {/* Barre de recherche */}
            <div className="border-border bg-card mt-8 max-w-4xl rounded-2xl border p-2.5 shadow-md">
              <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="marketplace-search" className="sr-only">
                  Rechercher les logiciels
                </label>
                <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 px-3">
                  <Search className="text-primary size-5 shrink-0" aria-hidden="true" />
                  <input
                    id="marketplace-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder="Rechercher un logiciel, une fonctionnalité ou un métier…"
                    className="placeholder:text-muted-foreground text-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Effacer la recherche"
                      className="text-muted-foreground hover:bg-muted flex size-8 items-center justify-center rounded-lg"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold shadow-sm transition-all"
                >
                  Rechercher <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
              <div className="border-border/70 mt-2.5 flex flex-wrap items-center gap-2 border-t px-2 pt-2.5">
                <span className="text-muted-foreground mr-1 text-[11px] font-semibold uppercase tracking-wide">
                  Filtres rapides :
                </span>
                {QUICK_FILTERS.map((filter) => (
                  <button
                    key={filter.category}
                    type="button"
                    onClick={() => applyQuickFilter(filter.category)}
                    className="border-border/70 bg-muted/40 text-foreground hover:bg-secondary hover:text-secondary-foreground rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors"
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Notice d'intégration */}
        <section className="border-border bg-card shadow-2xs mt-6 flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span className="bg-secondary text-secondary-foreground shadow-2xs flex size-10 shrink-0 items-center justify-center rounded-xl">
              <Workflow className="size-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-foreground text-sm font-bold">Intégration avec l’espace GUC</h2>
                <span className="bg-secondary text-secondary-foreground rounded-md px-2 py-0.5 text-[10px] font-semibold">
                  Présentation vitrine
                </span>
              </div>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                Cette vitrine illustre un écosystème ouvert d’outils connectés pour fluidifier les
                déclarations et la facturation.
              </p>
            </div>
          </div>
          <span className="bg-muted text-muted-foreground inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium">
            <span className="size-2 rounded-full bg-amber-500" />
            Catalogue de démonstration
          </span>
        </section>

        {/* Onglets Catégories & Grille de produits */}
        <section id="catalogue" className="scroll-mt-24 pt-8">
          <div className="border-border flex flex-col gap-4 border-b pb-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {CATEGORIES.map((item) => {
                const active = category === item.id;
                const count =
                  item.id === 'all'
                    ? PRODUCTS.length
                    : PRODUCTS.filter((product) => product.category === item.id).length;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(item.id)}
                    className={cn(
                      'shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all',
                      active
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    {item.label} ({count})
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <p aria-live="polite" className="text-muted-foreground font-medium">
                {visibleProducts.length}{' '}
                {visibleProducts.length === 1 ? 'fiche disponible' : 'fiches disponibles'}
              </p>
              <label className="text-muted-foreground inline-flex items-center gap-2">
                Trier :
                <span className="relative">
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.currentTarget.value)}
                    className="border-border bg-card text-foreground focus:border-primary min-h-9 appearance-none rounded-lg border py-1 pl-3 pr-8 text-xs font-semibold outline-none"
                  >
                    <option value="popular">Recommandation</option>
                    <option value="price-asc">Prix croissant</option>
                    <option value="price-desc">Prix décroissant</option>
                  </select>
                  <ChevronDown
                    className="text-muted-foreground pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </span>
              </label>
            </div>
          </div>

          {visibleProducts.length > 0 ? (
            <div className="mt-6 grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProducts.map((product) => (
                <MarketplaceCard
                  key={product.name}
                  product={product}
                  onSelect={setSelectedProduct}
                />
              ))}
            </div>
          ) : (
            <div className="border-border bg-card mt-6 rounded-2xl border border-dashed px-5 py-16 text-center">
              <CircleHelp className="text-muted-foreground mx-auto size-8" aria-hidden="true" />
              <h3 className="text-foreground mt-3 text-base font-bold">
                Aucun logiciel ne correspond à cette recherche
              </h3>
              <p className="text-muted-foreground mt-1 text-sm">
                Modifiez votre recherche ou réinitialisez les filtres.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
                className="bg-secondary text-secondary-foreground hover:bg-secondary/80 mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors"
              >
                Réinitialiser les filtres <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        {/* Section Avantages Partenaires */}
        <section className="mt-12 grid gap-4 md:grid-cols-3">
          {BENEFITS.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="border-border bg-card shadow-2xs flex items-start gap-3.5 rounded-2xl border p-5"
            >
              <span className="bg-secondary text-secondary-foreground shadow-2xs flex size-10 shrink-0 items-center justify-center rounded-xl">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-foreground text-sm font-bold">{title}</h3>
                <p className="text-muted-foreground mt-1 text-xs leading-5">{description}</p>
              </div>
            </article>
          ))}
        </section>

        {/* Section Mentions de démonstration */}
        <section className="border-border bg-muted/40 mb-8 mt-6 flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3">
            <BadgeCheck className="text-primary mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-foreground text-xs font-bold">
                Informations et offres à vérifier
              </h2>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                Les éditeurs, tarifs, certifications et fonctionnalités présentés sont illustratifs
                et permettent de visualiser l’intégration avec le GUC.
              </p>
            </div>
          </div>
          <span className="text-muted-foreground inline-flex shrink-0 items-center gap-2 text-xs">
            <FileCheck2 className="text-primary size-4" aria-hidden="true" />
            Catalogue de démonstration
          </span>
        </section>
      </main>

      <AppFooter variant="compact" />

      {selectedProduct && (
        <ProductDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} />
      )}
    </div>
  );
}
