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
  Menu,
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
import {
  DesktopLanguageSwitcher,
  MobileLanguageSwitcher,
} from '@/components/layout/mobile-language-switcher';

type CategoryId = 'accounting' | 'stock' | 'sif' | 'payroll' | 'logistics' | 'crm';

type Product = {
  name: string;
  version: string;
  category: CategoryId;
  categoryLabel: string;
  eyebrow: string;
  description: string;
  badge: string;
  features: { label: string; value: string }[];
  price: string;
  priceNote: string;
  icon: LucideIcon;
  featured?: boolean;
  searchTerms: string;
};

const CATEGORIES: { id: 'all' | CategoryId; label: string }[] = [
  { id: 'all', label: 'Tous les logiciels' },
  { id: 'accounting', label: 'Comptabilité & Finance' },
  { id: 'stock', label: 'Stock & Magasin' },
  { id: 'sif', label: 'Facturation & Caisse SIF' },
  { id: 'payroll', label: 'Ressources Humaines & Paie' },
  { id: 'logistics', label: 'Logistique & Fret' },
  { id: 'crm', label: 'CRM & Ventes' },
];

const QUICK_FILTERS: { label: string; category: CategoryId }[] = [
  { label: 'Comptabilité & Liasse', category: 'accounting' },
  { label: 'Facturation normalisée', category: 'sif' },
  { label: 'Stock & inventaire', category: 'stock' },
  { label: 'Ressources humaines & paie', category: 'payroll' },
  { label: 'Transport & logistique', category: 'logistics' },
  { label: 'CRM & devis', category: 'crm' },
];

const PRODUCTS: Product[] = [
  {
    name: 'NovaBooks ERP',
    version: 'v4.2',
    category: 'accounting',
    categoryLabel: 'SYSCOHADA révisé 2025',
    eyebrow: 'Comptabilité générale, liasse fiscale et gestion financière.',
    description:
      'Un aperçu de progiciel de comptabilité conçu pour centraliser les écritures et préparer des états financiers.',
    badge: 'Solution phare',
    features: [
      { label: 'Liasse fiscale DSF', value: 'Export de démonstration' },
      { label: 'Gestion comptable', value: 'SYSCOHADA' },
      { label: 'Multi-devises', value: 'XAF · EUR · USD' },
    ],
    price: '25 000',
    priceNote: 'Prix indicatif / mois',
    icon: Database,
    featured: true,
    searchTerms: 'comptabilité finance ohada liasse dsf fiscalité entreprise',
  },
  {
    name: 'StockPilot Pro',
    version: 'v3.8',
    category: 'stock',
    categoryLabel: 'Dépôts & inventaires',
    eyebrow: 'Suivi des stocks et des mouvements multi-sites.',
    description:
      'Un exemple d’outil pour organiser les inventaires, les dépôts et les alertes de réapprovisionnement.',
    badge: 'Multi-sites',
    features: [
      { label: 'Méthodes de calcul', value: 'PMP · FIFO' },
      { label: 'Gestion des dépôts', value: 'Multi-sites' },
      { label: 'Inventaire', value: 'Rapport exportable' },
    ],
    price: '20 000',
    priceNote: 'Prix indicatif / mois',
    icon: ShoppingBasket,
    searchTerms: 'stock magasin inventaire dépôt entrepôt douala yaoundé kribi',
  },
  {
    name: 'PayRoll Cameroun',
    version: '2025',
    category: 'payroll',
    categoryLabel: 'Ressources humaines & paie',
    eyebrow: 'Gestion de la paie et des déclarations sociales.',
    description:
      'Une maquette de solution RH pour organiser les données de paie et préparer les documents sociaux.',
    badge: 'RH & paie',
    features: [
      { label: 'Bulletins de paie', value: 'Gestion dématérialisée' },
      { label: 'Déclarations sociales', value: 'Aperçu DIPE' },
      { label: 'Espace employé', value: 'Portail inclus' },
    ],
    price: '18 000',
    priceNote: 'Prix indicatif / mois',
    icon: Users,
    searchTerms: 'paie payroll dipe cnps rh ressources humaines salariés',
  },
  {
    name: 'CaisseExpress SIF',
    version: 'POS',
    category: 'sif',
    categoryLabel: 'Facturation & caisse',
    eyebrow: 'Point de vente et suivi des factures.',
    description:
      'Une maquette de caisse pour visualiser le parcours de facturation et le suivi des ventes.',
    badge: 'Temps réel',
    features: [
      { label: 'Facturation', value: 'Aperçu SIF' },
      { label: 'Mode hors-ligne', value: 'Synchronisation à prévoir' },
      { label: 'Point de vente', value: 'Interface caisse' },
    ],
    price: '15 000',
    priceNote: 'Prix indicatif / mois',
    icon: Receipt,
    searchTerms: 'facturation sif caisse point vente qr code facture normalisée',
  },
  {
    name: 'CEMAC Cargo',
    version: 'Logistics',
    category: 'logistics',
    categoryLabel: 'Transport & logistique',
    eyebrow: 'Suivi logistique et gestion des expéditions.',
    description:
      'Un exemple de tableau de bord pour organiser des opérations de transport et de suivi de fret.',
    badge: 'Fret CEMAC',
    features: [
      { label: 'Transport', value: 'Suivi des opérations' },
      { label: 'Expéditions', value: 'Vue centralisée' },
      { label: 'Logistique', value: 'Rapports de suivi' },
    ],
    price: '45 000',
    priceNote: 'Prix indicatif / mois',
    icon: Truck,
    searchTerms: 'logistique fret transport douane conteneur transit cemac',
  },
  {
    name: 'ClientFlow CRM',
    version: 'B2B',
    category: 'crm',
    categoryLabel: 'CRM & ventes',
    eyebrow: 'Suivi de la relation client et des ventes.',
    description:
      'Un aperçu de CRM pour organiser les contacts, les devis et les étapes du suivi commercial.',
    badge: 'Gestion commerciale',
    features: [
      { label: 'Devis', value: 'Suivi commercial' },
      { label: 'Relances', value: 'Rappels configurables' },
      { label: 'Pipeline', value: 'Vue des opportunités' },
    ],
    price: '22 000',
    priceNote: 'Prix indicatif / mois',
    icon: BriefcaseBusiness,
    searchTerms: 'crm ventes devis b2b commerce clientflow paiements',
  },
];

const BENEFITS: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Cloud,
    title: 'Hébergement & disponibilité',
    description:
      'Les modalités d’hébergement et de disponibilité sont précisées par chaque éditeur dans sa fiche produit.',
  },
  {
    icon: ShieldCheck,
    title: 'Sécurité des échanges',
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

function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#e2e8f0] bg-[#f8f9ff]/95 shadow-[0_1px_8px_rgba(18,59,99,0.06)] backdrop-blur-xl">
      <div className="mx-auto flex min-h-20 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-8">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3"
          aria-label="GUC Cameroun, accueil"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#002546] text-white">
            <Landmark className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-base font-bold tracking-tight text-[#002546]">
              GUC
              <span className="rounded bg-[#dce9ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#43474e]">
                MINFI / DGI
              </span>
            </span>
            <span className="hidden text-[11px] text-[#596b80] sm:block">
              Guichet Unique du Contribuable · Cameroun
            </span>
          </span>
        </Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 xl:flex">
          <Link
            href="/"
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            Accueil
          </Link>
          <Link
            href="/about"
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            À propos
          </Link>
          <Link
            href="/features"
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            Fonctionnalités
          </Link>
          <Link
            href="/marketplace"
            aria-current="page"
            className="rounded-lg bg-[#dce9ff] px-3 py-2 text-sm font-semibold text-[#002546]"
          >
            Marketplace
          </Link>
          <Link
            href="/support"
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            FAQ &amp; Contact
          </Link>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden xl:flex">
            <DesktopLanguageSwitcher href="/marketplace" />
          </div>
          <Link
            href="/login"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-[#002546] hover:bg-[#eff4ff] sm:inline-flex"
          >
            Se connecter
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center justify-center rounded-xl bg-[#00629f] px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#004a7a] sm:px-4 sm:text-sm"
          >
            Créer un compte
          </Link>
          <details className="group relative xl:hidden">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg border border-[#dce4ef] text-[#002546] [&::-webkit-details-marker]:hidden">
              <Menu className="size-5 group-open:hidden" aria-hidden="true" />
              <X className="hidden size-5 group-open:block" aria-hidden="true" />
              <span className="sr-only">Ouvrir le menu</span>
            </summary>
            <nav
              aria-label="Navigation mobile"
              className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-60 flex-col gap-1 rounded-xl border border-[#e2e8f0] bg-white p-2 shadow-lg"
            >
              <Link href="/" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                Accueil
              </Link>
              <Link href="/about" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                À propos
              </Link>
              <Link href="/features" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                Fonctionnalités
              </Link>
              <Link
                href="/marketplace"
                aria-current="page"
                className="rounded-lg bg-[#eff4ff] px-3 py-2.5 text-sm font-semibold text-[#002546]"
              >
                Marketplace
              </Link>
              <Link href="/support" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                FAQ &amp; Contact
              </Link>
              <div className="my-1 border-t border-[#e2e8f0]" />
              <Link href="/login" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                Se connecter
              </Link>
              <MobileLanguageSwitcher href="/marketplace" />
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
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
      className={`flex h-full flex-col rounded-xl border bg-white p-4 shadow-[0_1px_3px_rgba(18,59,99,0.04)] transition-shadow hover:shadow-[0_8px_24px_rgba(18,59,99,0.1)] sm:p-5 ${
        product.featured ? 'border-[#a9c7ec]' : 'border-[#e7edf5]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#dce9ff] text-[#123b63]">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-semibold text-[#002546]">{product.name}</h3>
              <span className="rounded bg-[#f1f5fb] px-1.5 py-0.5 text-[9px] font-medium text-[#596b80]">
                {product.version}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-[#00629f]">{product.categoryLabel}</p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-[#eff4ff] px-2 py-1 text-[9px] font-medium text-[#234871]">
          {product.badge}
        </span>
      </div>

      <div className="mt-4">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#f4f7fb] px-2 py-1 text-[10px] font-medium text-[#234871]">
          <BadgeCheck className="size-3.5 text-[#00629f]" aria-hidden="true" />
          Présentation de démonstration
        </span>
        <p className="mt-3 min-h-[3rem] text-xs leading-5 text-[#596b80]">{product.description}</p>
      </div>

      <dl className="mt-4 space-y-2 rounded-lg bg-[#eff4ff] p-3">
        {product.features.map(({ label, value }) => (
          <div key={label} className="flex items-start justify-between gap-3 text-[10px] leading-4">
            <dt className="text-[#596b80]">{label}</dt>
            <dd className="text-right font-medium text-[#234871]">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto pt-5">
        <div className="mb-3 flex items-end justify-between gap-2">
          <div>
            <p className="text-[9px] text-[#7890aa]">{product.priceNote}</p>
            <p className="text-xl font-bold tabular-nums text-[#002546]">
              {product.price}{' '}
              <span className="text-[10px] font-medium text-[#596b80]">FCFA / mois</span>
            </p>
          </div>
          <span className="rounded-md bg-[#f4f7fb] px-2 py-1 text-[9px] text-[#596b80]">
            Tarif fictif
          </span>
        </div>
        <button
          type="button"
          onClick={() => onSelect(product)}
          className={`inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            product.featured
              ? 'bg-[#002546] text-white hover:bg-[#123b63]'
              : 'bg-[#dce9ff] text-[#002546] hover:bg-[#c7dcfa]'
          }`}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001c37]/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-dialog-title"
        className="w-full max-w-lg rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-[0_16px_48px_rgba(0,0,0,0.2)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-[#dce9ff] text-[#123b63]">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="product-dialog-title" className="font-semibold text-[#002546]">
                {product.name}
              </h2>
              <p className="text-xs text-[#7890aa]">{product.categoryLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[#596b80] hover:bg-[#eff4ff]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-5 text-sm leading-6 text-[#596b80]">{product.eyebrow}</p>
        <div className="mt-4 rounded-lg bg-[#fff4df] p-3 text-xs leading-5 text-[#765b24]">
          Cette fiche et son tarif sont des données de démonstration. La souscription et
          l’interconnexion ne sont pas activées depuis cette vitrine.
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-lg border border-[#dce4ef] px-4 py-2 text-xs font-semibold text-[#234871] hover:bg-[#f4f7fb]"
          >
            Fermer
          </button>
          <Link
            href="/register"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#00629f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004a7a]"
          >
            Créer un compte GUC <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="mt-10 border-t border-[#e2e8f0] bg-[#eff4ff] px-4 py-8 md:px-8">
      <div className="mx-auto grid max-w-[1440px] gap-6 text-xs text-[#596b80] md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2 font-semibold text-[#002546]">
            <span className="flex size-8 items-center justify-center rounded-md bg-[#002546] text-white">
              <Landmark className="size-4" aria-hidden="true" />
            </span>
            GUC Cameroun
          </Link>
          <p className="mt-3 max-w-xs leading-5">
            Guichet Unique du Contribuable · République du Cameroun.
          </p>
        </div>
        <div>
          <h2 className="font-semibold text-[#002546]">Navigation</h2>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/" className="hover:text-[#00629f]">
                Accueil
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-[#00629f]">
                À propos
              </Link>
            </li>
            <li>
              <Link href="/features" className="hover:text-[#00629f]">
                Fonctionnalités
              </Link>
            </li>
            <li>
              <Link href="/marketplace" className="hover:text-[#00629f]">
                Marketplace SaaS
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="font-semibold text-[#002546]">Espace usagers</h2>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/register" className="hover:text-[#00629f]">
                Créer un compte
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-[#00629f]">
                Se connecter
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="font-semibold text-[#002546]">Assistance</h2>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/support" className="hover:text-[#00629f]">
                FAQ &amp; Contact
              </Link>
            </li>
            <li>
              <a href="tel:8200" className="hover:text-[#00629f]">
                Ligne d’assistance : 8200
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-6 flex max-w-[1440px] flex-col justify-between gap-2 rounded-lg bg-white/70 px-4 py-3 text-[10px] text-[#596b80] sm:flex-row sm:items-center">
        <span className="font-semibold text-[#002546]">RÉPUBLIQUE DU CAMEROUN · CEMAC</span>
        <span>
          © {new Date().getFullYear()} Guichet Unique du Contribuable. Maquette de démonstration.
        </span>
      </div>
    </footer>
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
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 md:px-8">
        <div className="flex flex-col justify-between gap-3 py-4 lg:flex-row lg:items-center">
          <nav aria-label="Fil d’Ariane" className="flex flex-wrap items-center gap-2 text-[10px]">
            <span className="font-medium uppercase tracking-wide text-[#7890aa]">
              Guichet Unique du Contribuable
            </span>
            <span aria-hidden="true" className="text-[#aab8c8]">
              /
            </span>
            <span className="font-semibold text-[#002546]" aria-current="page">
              Marketplace SaaS intégrée
            </span>
            <span className="rounded-full bg-[#e5eeff] px-2 py-1 font-medium text-[#234871]">
              Aperçus de démonstration
            </span>
          </nav>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#dce9ff] px-3 py-1 text-[10px] font-medium text-[#234871]">
              <BadgeCheck className="size-3.5 text-[#00629f]" aria-hidden="true" />
              Fiches illustratives
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4ff] px-3 py-1 text-[10px] font-medium text-[#596b80]">
              <PackageCheck className="size-3.5 text-[#00629f]" aria-hidden="true" />
              Offres à confirmer auprès des éditeurs
            </span>
          </div>
        </div>

        <section className="relative my-2 overflow-hidden rounded-xl bg-gradient-to-br from-[#002546] via-[#123b63] to-[#dce9ff] p-5 text-white shadow-sm sm:p-8 lg:p-10">
          <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-[#76bbff]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 right-1/4 size-72 rounded-full bg-[#76bbff]/10 blur-2xl" />
          <div className="relative max-w-4xl">
            <span className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#eaf1ff]">
              <Workflow className="size-3.5 text-[#a6c9f9]" aria-hidden="true" />
              Écosystème logiciel GUC
            </span>
            <h1 className="mt-4 max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              Découvrez des logiciels pour piloter et développer votre activité
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-[#d2e4ff] sm:text-base">
              Parcourez des exemples de solutions de comptabilité, facturation, paie, gestion de
              stocks et logistique. Les fiches, tarifs et intégrations affichés sont fictifs.
            </p>

            <div className="mt-6 max-w-4xl rounded-xl bg-white p-2 text-[#0b1c30] shadow-md sm:p-2.5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="marketplace-search" className="sr-only">
                  Rechercher les logiciels
                </label>
                <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2">
                  <Search className="size-5 shrink-0 text-[#00629f]" aria-hidden="true" />
                  <input
                    id="marketplace-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder="Rechercher un logiciel, une fonctionnalité ou un métier…"
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#7890aa]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Effacer la recherche"
                      className="flex size-8 items-center justify-center rounded-md text-[#596b80] hover:bg-[#eff4ff]"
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
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#00629f] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#004a7a]"
                >
                  Rechercher <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-[#f4f7fb] px-2.5 py-2">
                <span className="mr-1 text-[9px] font-semibold uppercase tracking-wide text-[#596b80]">
                  Filtres rapides :
                </span>
                {QUICK_FILTERS.map((filter) => (
                  <button
                    key={filter.category}
                    type="button"
                    onClick={() => applyQuickFilter(filter.category)}
                    className="rounded-md bg-white px-2 py-1 text-[10px] font-medium text-[#234871] transition-colors hover:bg-[#dce9ff]"
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-4 flex flex-col justify-between gap-3 rounded-xl bg-[#eff4ff] p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#00629f] text-white">
              <Workflow className="size-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[#002546]">
                  Intégration avec l’espace GUC
                </h2>
                <span className="rounded bg-[#dce9ff] px-2 py-0.5 text-[9px] font-semibold text-[#234871]">
                  Présentation uniquement
                </span>
              </div>
              <p className="mt-1 max-w-4xl text-xs leading-5 text-[#596b80]">
                Cette maquette illustre un catalogue d’outils. La souscription, la synchronisation
                et les interconnexions ne sont pas activées.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 self-end rounded-md bg-white px-2.5 py-2 text-[10px] font-medium text-[#596b80] sm:self-auto">
            <span className="size-2 rounded-full bg-[#d49a32]" />
            Service de démonstration
          </span>
        </section>

        <section id="catalogue" className="scroll-mt-24 pt-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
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
                    className={`shrink-0 rounded-lg px-3 py-2 text-[10px] font-medium transition-colors ${
                      active
                        ? 'bg-[#002546] text-white shadow-sm'
                        : 'bg-[#e5eeff] text-[#596b80] hover:bg-[#dce9ff] hover:text-[#002546]'
                    }`}
                  >
                    {item.label} ({count})
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-[10px]">
              <p aria-live="polite" className="text-[#596b80]">
                {visibleProducts.length}{' '}
                {visibleProducts.length === 1
                  ? 'fiche de démonstration'
                  : 'fiches de démonstration'}
              </p>
              <label className="inline-flex items-center gap-2 text-[#596b80]">
                Trier :
                <span className="relative">
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.currentTarget.value)}
                    className="min-h-9 appearance-none rounded-md border border-[#dce4ef] bg-white py-1 pl-2.5 pr-8 font-medium text-[#234871] outline-none focus:border-[#00629f]"
                  >
                    <option value="popular">Recommandation</option>
                    <option value="price-asc">Prix croissant</option>
                    <option value="price-desc">Prix décroissant</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-[#596b80]"
                    aria-hidden="true"
                  />
                </span>
              </label>
            </div>
          </div>

          {visibleProducts.length > 0 ? (
            <div className="mt-4 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProducts.map((product) => (
                <MarketplaceCard
                  key={product.name}
                  product={product}
                  onSelect={setSelectedProduct}
                />
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-[#cbd6e5] bg-white px-5 py-12 text-center">
              <CircleHelp className="mx-auto size-7 text-[#7890aa]" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold text-[#002546]">
                Aucun logiciel ne correspond à cette recherche
              </h3>
              <p className="mt-1 text-xs text-[#596b80]">
                Modifiez votre recherche ou réinitialisez les filtres.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
                className="mt-4 inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#dce9ff] px-3 py-2 text-xs font-semibold text-[#234871] hover:bg-[#c7dcfa]"
              >
                Réinitialiser les filtres <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        <section className="mt-8 grid gap-3 md:grid-cols-3">
          {BENEFITS.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="flex items-start gap-3 rounded-xl border border-[#e7edf5] bg-white p-4"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#dce9ff] text-[#234871]">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#002546]">{title}</h3>
                <p className="mt-1 text-xs leading-5 text-[#596b80]">{description}</p>
              </div>
            </article>
          ))}
        </section>

        <section className="mt-4 flex flex-col justify-between gap-3 rounded-xl bg-[#e5eeff] p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3">
            <BadgeCheck className="mt-0.5 size-5 shrink-0 text-[#00629f]" aria-hidden="true" />
            <div>
              <h2 className="text-xs font-semibold text-[#002546]">
                Informations et offres à vérifier
              </h2>
              <p className="mt-1 text-[10px] leading-5 text-[#596b80]">
                Les éditeurs, tarifs, certifications, performances et intégrations présentés sont
                fictifs et ne constituent pas une offre commerciale ou une certification officielle.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 text-[10px] text-[#596b80]">
            <FileCheck2 className="size-4 text-[#00629f]" aria-hidden="true" />
            Catalogue de démonstration
          </span>
        </section>
      </main>
      <SiteFooter />
      {selectedProduct && (
        <ProductDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} />
      )}
    </div>
  );
}
