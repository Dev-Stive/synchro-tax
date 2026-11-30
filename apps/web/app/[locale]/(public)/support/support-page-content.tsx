'use client';

import { useMemo, useState, type FormEvent, type ChangeEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  CloudUpload,
  FileText,
  Headphones,
  Home,
  Landmark,
  Mail,
  MapPin,
  Menu,
  MessageSquareText,
  Phone,
  Search,
  Send,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  DesktopLanguageSwitcher,
  MobileLanguageSwitcher,
} from '@/components/layout/mobile-language-switcher';

const CATEGORIES = [
  { id: 'all', label: 'Toutes les questions' },
  { id: 'account', label: 'Généralités & compte' },
  { id: 'declarations', label: 'Déclarations & TVA SIF' },
  { id: 'payments', label: 'Télépaiements BEAC' },
  { id: 'marketplace', label: 'Marketplace SaaS' },
  { id: 'security', label: 'Sécurité & normes' },
] as const;

type CategoryId = (typeof CATEGORIES)[number]['id'];

const FAQS: {
  category: Exclude<CategoryId, 'all'>;
  question: string;
  answer: string;
  keywords: string;
  icon: typeof CircleHelp;
}[] = [
  {
    category: 'account',
    question: 'Qu’est-ce que le Guichet Unique du Contribuable (GUC) ?',
    answer:
      'Le GUC est présenté comme un espace numérique destiné à regrouper des démarches et des services utiles aux contribuables. Les services effectivement disponibles dépendent du déploiement de la plateforme.',
    keywords: 'guichet contribuable MINFI DGI plateforme',
    icon: CircleHelp,
  },
  {
    category: 'account',
    question: 'L’adhésion au GUC est-elle obligatoire ?',
    answer:
      'Les obligations applicables varient selon le régime fiscal, l’activité et les textes en vigueur. Vérifiez votre situation auprès de votre centre des impôts ou d’un conseiller fiscal avant d’effectuer une démarche.',
    keywords: 'adhésion obligatoire régime fiscal entreprise',
    icon: ShieldCheck,
  },
  {
    category: 'account',
    question: 'Quels documents sont requis pour s’inscrire ?',
    answer:
      'Les pièces peuvent varier selon le type de compte et votre situation. Préparez votre NIU et les documents d’identification de l’entreprise et de son représentant légal ; la liste définitive vous sera indiquée pendant le parcours d’inscription.',
    keywords: 'documents inscription NIU RCCM compte',
    icon: FileText,
  },
  {
    category: 'declarations',
    question: 'Comment fonctionne la facturation électronique normalisée SIF ?',
    answer:
      'Le service de facturation SIF est destiné à préparer et suivre des factures normalisées. Les exigences de conformité et les étapes à suivre dépendent des règles en vigueur et des fonctionnalités effectivement ouvertes sur la plateforme.',
    keywords: 'facturation électronique normalisée SIF QR code facture',
    icon: BadgeCheck,
  },
  {
    category: 'declarations',
    question: 'Comment obtenir son Attestation de Non-Redevance (ANR) ?',
    answer:
      'La disponibilité d’une attestation dépend de votre dossier et des conditions fixées par l’administration. Consultez votre espace contribuable ou rapprochez-vous de votre centre des impôts pour connaître les étapes applicables à votre situation.',
    keywords: 'attestation non-redevance ANR quitus télécharger',
    icon: FileText,
  },
  {
    category: 'payments',
    question: 'Quels sont les moyens de paiement acceptés sur le GUC ?',
    answer:
      'Les moyens de paiement proposés peuvent varier selon le service et le déploiement. Consultez les options affichées lors de votre démarche et vérifiez toujours le bénéficiaire et la référence avant de confirmer un règlement.',
    keywords: 'paiement moyens BEAC SYGMA Orange Money MTN Mobile Money',
    icon: Landmark,
  },
  {
    category: 'payments',
    question: 'Y a-t-il des frais bancaires supplémentaires ?',
    answer:
      'D’éventuels frais dépendent du canal de paiement et de votre prestataire. Vérifiez les frais affichés par votre banque ou votre opérateur avant de valider la transaction.',
    keywords: 'frais bancaires coûts virement paiement',
    icon: Landmark,
  },
  {
    category: 'marketplace',
    question: 'Dois-je créer un compte séparé pour les logiciels SaaS ?',
    answer:
      'Les modalités d’accès dépendent de chaque éditeur et de l’intégration proposée. Consultez la fiche du logiciel dans la marketplace pour connaître les conditions de création de compte.',
    keywords: 'compte logiciel SaaS marketplace éditeur',
    icon: ArrowUpRight,
  },
  {
    category: 'marketplace',
    question: 'Puis-je résilier ou modifier ma formule SaaS librement ?',
    answer:
      'Les conditions de modification ou de résiliation sont définies par l’éditeur du logiciel et son contrat. Consultez les conditions de l’offre ou contactez directement l’éditeur concerné.',
    keywords: 'résilier modifier formule abonnement SaaS',
    icon: ArrowUpRight,
  },
  {
    category: 'security',
    question: 'Mes données comptables sont-elles confidentielles et protégées ?',
    answer:
      'La protection des informations dépend des mesures de sécurité et des règles applicables au service utilisé. Ne partagez jamais votre mot de passe ou vos codes de vérification ; consultez les mentions de confidentialité officielles pour les détails.',
    keywords: 'sécurité confidentialité données comptables ANTIC mot de passe',
    icon: ShieldCheck,
  },
];

const QUICK_SEARCHES = [
  { label: 'Attribution NIU', query: 'NIU' },
  { label: 'Sceau QR Code SIF', query: 'SIF' },
  { label: 'Téléchargement ANR', query: 'ANR' },
  { label: 'Virement SYGMA', query: 'SYGMA' },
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
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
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
            className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
          >
            Marketplace
          </Link>
          <Link
            href="/support"
            aria-current="page"
            className="rounded-lg bg-[#dce9ff] px-3 py-2 text-sm font-semibold text-[#002546]"
          >
            FAQ &amp; Contact
          </Link>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden lg:flex">
            <DesktopLanguageSwitcher href="/support" />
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
          <details className="group relative lg:hidden">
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
                className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]"
              >
                Marketplace
              </Link>
              <Link
                href="/support"
                aria-current="page"
                className="rounded-lg bg-[#eff4ff] px-3 py-2.5 text-sm font-semibold text-[#002546]"
              >
                FAQ &amp; Contact
              </Link>
              <div className="my-1 border-t border-[#e2e8f0]" />
              <Link href="/login" className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]">
                Se connecter
              </Link>
              <MobileLanguageSwitcher href="/support" />
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-[#e2e8f0] bg-[#f1f5fb] px-4 py-8 md:px-8">
      <div className="mx-auto max-w-[1440px]">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 font-semibold text-[#002546]">
              <span className="flex size-8 items-center justify-center rounded-md bg-[#002546] text-white">
                <Landmark className="size-4" aria-hidden="true" />
              </span>
              GUC Cameroun
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-5 text-[#596b80]">
              Guichet Unique du Contribuable, au service d’une fiscalité plus accessible et
              connectée.
            </p>
            <div className="mt-3 flex gap-2">
              {['CGI 2025', 'ANTIC'].map((label) => (
                <span
                  key={label}
                  className="rounded bg-[#dce9ff] px-2 py-1 text-[9px] font-semibold text-[#234871]"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-wide text-[#002546]">
              Navigation
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-[#596b80]">
              <li>
                <Link href="/" className="hover:text-[#00629f]">
                  Accueil
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#00629f]">
                  À propos du GUC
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
            <h2 className="text-[10px] font-bold uppercase tracking-wide text-[#002546]">
              Espace usagers
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-[#596b80]">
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
              <li>
                <Link href="/features" className="hover:text-[#00629f]">
                  Déclarations en ligne
                </Link>
              </li>
              <li>
                <Link href="/features" className="hover:text-[#00629f]">
                  Télépaiement
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-[10px] font-bold uppercase tracking-wide text-[#002546]">
              Assistance
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-[#596b80]">
              <li>
                <Link href="/support" className="hover:text-[#00629f]">
                  Centre d’aide
                </Link>
              </li>
              <li>
                <Link href="/support" className="hover:text-[#00629f]">
                  FAQ &amp; Guides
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
        <div className="mt-7 flex flex-col justify-between gap-3 rounded-lg bg-white px-4 py-3 text-[11px] text-[#596b80] sm:flex-row sm:items-center">
          <span className="font-semibold text-[#002546]">République du Cameroun · CEMAC</span>
          <span>
            © {new Date().getFullYear()} Ministère des Finances — Direction Générale des Impôts.
          </span>
          <a href="tel:+237222201800" className="font-semibold text-[#002546]">
            Ligne verte : +237 222 20 18 00 / 8200
          </a>
        </div>
      </div>
    </footer>
  );
}

export default function SupportPageContent({ supportReference }: { supportReference?: string }) {
  const reference = supportReference?.trim().slice(0, 128);
  const initialDetails = reference ? `Référence de suivi : ${reference}\n\n` : undefined;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryId>('all');
  const [fileName, setFileName] = useState('');
  const [fileError, setFileError] = useState('');
  const [demoMessage, setDemoMessage] = useState('');
  const [appointmentMessage, setAppointmentMessage] = useState('');

  const visibleFaqs = useMemo(() => {
    const search = normalize(query.trim());
    return FAQS.filter((faq) => {
      const matchesCategory = category === 'all' || faq.category === category;
      const matchesSearch =
        search.length === 0 ||
        normalize(`${faq.question} ${faq.answer} ${faq.keywords}`).includes(search);
      return matchesCategory && matchesSearch;
    });
  }, [category, query]);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    setFileError('');
    setFileName('');
    if (!file) return;

    const allowedExtension = /\.(pdf|png|jpe?g|xml)$/i.test(file.name);
    if (!allowedExtension) {
      setFileError('Format non accepté. Choisissez un fichier PDF, PNG, JPG ou XML.');
      event.currentTarget.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setFileError('Le fichier dépasse la limite de 10 Mo.');
      event.currentTarget.value = '';
      return;
    }

    setFileName(file.name);
  }

  function submitDemoRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDemoMessage(
      'Mode démonstration : votre demande n’a pas été envoyée. Le formulaire sera connecté au service d’assistance ultérieurement.',
    );
  }

  function runQuickSearch(value: string) {
    setCategory('all');
    setQuery(value);
    document.getElementById('faq-search')?.focus();
  }

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden bg-gradient-to-b from-[#dce9ff] via-[#eff4ff] to-[#f8f9ff]">
          <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-[#76bbff]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 left-1/4 size-72 rounded-full bg-[#d3e4fe]/50 blur-3xl" />
          <div className="relative mx-auto max-w-[1440px] px-4 pb-10 pt-5 md:px-8 md:pb-12">
            <nav
              aria-label="Fil d’Ariane"
              className="mb-5 flex items-center justify-center gap-2 text-xs text-[#596b80]"
            >
              <Link href="/" className="inline-flex items-center gap-1 hover:text-[#00629f]">
                <Home className="size-3.5" aria-hidden="true" />
                Accueil
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[#002546]" aria-current="page">
                FAQ &amp; Contact
              </span>
            </nav>
            <div className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#234871]">
                <span className="size-1.5 rounded-full bg-[#00629f]" />
                Centre d’aide et assistance contribuable
              </span>
              <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#002546] sm:text-4xl">
                Comment pouvons-nous vous aider aujourd’hui ?
              </h1>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#596b80] sm:text-base">
                Trouvez des réponses à vos questions ou consultez les options de contact et
                d’assistance disponibles.
              </p>
              <div className="mx-auto mt-6 flex max-w-2xl flex-col gap-2 rounded-xl border border-[#e2e8f0] bg-white p-2 shadow-[0_4px_16px_rgba(18,59,99,0.08)] sm:flex-row">
                <label htmlFor="faq-search" className="sr-only">
                  Rechercher dans les questions fréquentes
                </label>
                <div className="flex min-w-0 flex-1 items-center gap-2 px-2">
                  <Search className="size-5 shrink-0 text-[#7890aa]" aria-hidden="true" />
                  <input
                    id="faq-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder="Rechercher une question, une procédure (ex. NIU, TVA, SIF)…"
                    className="min-h-10 w-full bg-transparent text-sm text-[#002546] outline-none placeholder:text-[#7890aa]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('faq-list')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#00629f] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#004a7a]"
                >
                  Rechercher <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="text-[9px] font-semibold uppercase tracking-wide text-[#596b80]">
                  Requêtes fréquentes :
                </span>
                {QUICK_SEARCHES.map(({ label, query: quickQuery }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => runQuickSearch(quickQuery)}
                    className="rounded-md bg-white/80 px-2 py-1 text-[10px] font-medium text-[#234871] hover:bg-white"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="faq-list" className="px-4 py-10 md:px-8 md:py-12">
          <div className="mx-auto max-w-[1440px]">
            <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#00629f]">
                  Base de connaissances
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-[#002546] sm:text-2xl">
                  Foire aux questions
                </h2>
              </div>
              <p className="text-[11px] text-[#7890aa]">
                Informations indicatives — confirmez les obligations applicables auprès de
                l’administration.
              </p>
            </div>
            <div className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-2">
              {CATEGORIES.map((item) => {
                const isActive = category === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setCategory(item.id)}
                    className={`shrink-0 rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#002546] text-white'
                        : 'bg-[#eff4ff] text-[#596b80] hover:bg-[#dce9ff] hover:text-[#002546]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            {visibleFaqs.length > 0 ? (
              <div className="grid gap-3 lg:grid-cols-2">
                {visibleFaqs.map((faq) => {
                  const Icon = faq.icon;
                  return (
                    <details
                      key={faq.question}
                      className="group rounded-xl border border-[#edf0f5] bg-white p-4 shadow-[0_1px_3px_rgba(18,59,99,0.04)] transition-shadow hover:shadow-[0_4px_12px_rgba(18,59,99,0.08)]"
                    >
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
                        <span className="flex items-start gap-3">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#dce9ff] text-[#234871]">
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="pt-1 text-sm font-semibold leading-5 text-[#002546]">
                            {faq.question}
                          </span>
                        </span>
                        <ChevronDown
                          className="mt-1 size-4 shrink-0 text-[#7890aa] transition-transform group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <p className="ml-11 mt-3 border-t border-[#edf0f5] pt-3 text-sm leading-6 text-[#596b80]">
                        {faq.answer}
                      </p>
                    </details>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#cbd6e5] bg-white px-5 py-12 text-center">
                <Search className="mx-auto size-6 text-[#7890aa]" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-[#002546]">
                  Aucune question ne correspond à votre recherche.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategory('all');
                  }}
                  className="mt-2 text-xs font-semibold text-[#00629f] hover:underline"
                >
                  Effacer les filtres
                </button>
              </div>
            )}
          </div>
        </section>

        <section id="contact" className="bg-[#eff4ff] px-4 py-10 md:px-8 md:py-14">
          <div className="mx-auto max-w-[1440px]">
            <div className="mx-auto mb-7 max-w-2xl text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#00629f]">
                Assistance contribuable
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-[#002546] sm:text-2xl">
                Transmettre une demande ou joindre un inspecteur
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#596b80]">
                Décrivez votre besoin pour préparer une demande d’assistance. L’envoi réel du
                formulaire sera connecté ultérieurement.
              </p>
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-12">
              <form
                onSubmit={submitDemoRequest}
                onChange={() => setDemoMessage('')}
                className="space-y-4 rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_1px_3px_rgba(18,59,99,0.04)] sm:p-6 lg:col-span-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf0f5] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-[#dce9ff] text-[#234871]">
                      <MessageSquareText className="size-4" aria-hidden="true" />
                    </span>
                    <h3 className="text-sm font-semibold text-[#002546]">
                      Formulaire d’assistance
                    </h3>
                  </div>
                  <span className="rounded-md bg-[#eff4ff] px-2 py-1 text-[10px] font-medium text-[#596b80]">
                    Démonstration · aucun envoi
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="support-name" className="text-xs font-medium text-[#234871]">
                      Nom complet *
                    </label>
                    <input
                      id="support-name"
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={120}
                      placeholder="Ex. Jean-Paul Fotso"
                      className="mt-1.5 min-h-10 w-full rounded-lg border border-[#dce4ef] px-3 text-sm outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="support-email" className="text-xs font-medium text-[#234871]">
                      Adresse e-mail *
                    </label>
                    <input
                      id="support-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                      placeholder="direction@entreprise.cm"
                      className="mt-1.5 min-h-10 w-full rounded-lg border border-[#dce4ef] px-3 text-sm outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="support-niu" className="text-xs font-medium text-[#234871]">
                      NIU de l’entreprise *
                    </label>
                    <input
                      id="support-niu"
                      name="niu"
                      required
                      minLength={13}
                      maxLength={15}
                      pattern="[A-Za-z0-9]{13,15}"
                      title="Saisissez un NIU de 13 à 15 caractères alphanumériques."
                      placeholder="M012345678901A"
                      className="mt-1.5 min-h-10 w-full rounded-lg border border-[#dce4ef] px-3 text-sm uppercase outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="support-regime" className="text-xs font-medium text-[#234871]">
                      Régime / statut fiscal *
                    </label>
                    <select
                      id="support-regime"
                      name="regime"
                      required
                      defaultValue=""
                      className="mt-1.5 min-h-10 w-full rounded-lg border border-[#dce4ef] bg-white px-3 text-sm outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
                    >
                      <option value="" disabled>
                        Choisir une option
                      </option>
                      <option value="dge">Direction des Grandes Entreprises (DGE)</option>
                      <option value="cime">
                        Centre des Impôts des Moyennes Entreprises (CIME)
                      </option>
                      <option value="cdi">Centre Déconcentré des Impôts (CDI)</option>
                      <option value="onecca">Mandataire / Expert-comptable</option>
                      <option value="other">Autre situation</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="support-subject" className="text-xs font-medium text-[#234871]">
                    Objet de la demande *
                  </label>
                  <select
                    id="support-subject"
                    name="subject"
                    required
                    defaultValue=""
                    className="mt-1.5 min-h-10 w-full rounded-lg border border-[#dce4ef] bg-white px-3 text-sm outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
                  >
                    <option value="" disabled>
                      Choisir un sujet
                    </option>
                    <option value="declarations">Déclaration (DSF, TVA, acomptes)</option>
                    <option value="payment">Télépaiement ou justificatif</option>
                    <option value="sif">Facturation électronique SIF</option>
                    <option value="marketplace">Marketplace et logiciels SaaS</option>
                    <option value="anr">Attestation ANR ou quittance</option>
                    <option value="other">Autre demande</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="support-details" className="text-xs font-medium text-[#234871]">
                    Détails de votre demande *
                  </label>
                  <textarea
                    id="support-details"
                    name="details"
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={4}
                    defaultValue={initialDetails}
                    placeholder="Décrivez votre besoin sans inclure de mot de passe, code OTP ou donnée bancaire."
                    className="mt-1.5 w-full resize-y rounded-lg border border-[#dce4ef] px-3 py-2.5 text-sm leading-5 outline-none transition focus:border-[#00629f] focus:ring-2 focus:ring-[#00629f]/15"
                  />
                </div>

                <div>
                  <label htmlFor="support-file" className="text-xs font-medium text-[#234871]">
                    Pièce jointe (facultative, 10 Mo maximum)
                  </label>
                  <label
                    htmlFor="support-file"
                    className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#cbd6e5] bg-[#f4f7fb] px-4 py-5 text-center transition hover:bg-[#eff4ff]"
                  >
                    <CloudUpload className="size-6 text-[#7890aa]" aria-hidden="true" />
                    <span className="mt-2 text-xs font-medium text-[#234871]">
                      Cliquez pour choisir un fichier
                    </span>
                    <span className="mt-1 text-[10px] text-[#7890aa]">
                      PDF, PNG, JPG ou XML · 10 Mo max.
                    </span>
                    {fileName && (
                      <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#26734b]">
                        <Check className="size-3.5" aria-hidden="true" />
                        {fileName}
                      </span>
                    )}
                  </label>
                  <input
                    id="support-file"
                    name="attachment"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.xml,application/pdf,image/png,image/jpeg,text/xml,application/xml"
                    onChange={chooseFile}
                    className="sr-only"
                  />
                  {fileError && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-[#ba1a1a]">
                      {fileError}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-start justify-between gap-3 border-t border-[#edf0f5] pt-4 sm:flex-row sm:items-center">
                  <p className="flex items-start gap-2 text-[10px] leading-4 text-[#596b80]">
                    <ShieldCheck
                      className="mt-0.5 size-4 shrink-0 text-[#00629f]"
                      aria-hidden="true"
                    />
                    N’incluez pas d’informations d’authentification ou de paiement.
                  </p>
                  <button
                    type="submit"
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#002546] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#123b63] sm:w-auto"
                  >
                    Préparer ma demande <Send className="size-4" aria-hidden="true" />
                  </button>
                </div>
                {demoMessage && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="rounded-lg border border-[#cbdcf3] bg-[#eff4ff] p-3 text-xs leading-5 text-[#234871]"
                  >
                    {demoMessage}
                  </p>
                )}
              </form>

              <aside className="space-y-4 lg:col-span-5">
                <div className="rounded-xl bg-gradient-to-br from-[#002546] to-[#123b63] p-5 text-white shadow-[0_4px_16px_rgba(18,59,99,0.12)]">
                  <span className="inline-flex rounded-md bg-[#00629f] px-2 py-1 text-[9px] font-semibold uppercase tracking-wide text-white">
                    Coordonnée indiquée dans le design
                  </span>
                  <p className="mt-4 text-[10px] font-semibold uppercase tracking-wide text-[#d2e4ff]">
                    Ligne d’assistance
                  </p>
                  <a
                    href="tel:8200"
                    className="mt-1 inline-block text-3xl font-bold tracking-tight"
                  >
                    8200
                  </a>
                  <p className="mt-2 text-xs leading-5 text-[#d2e4ff]">
                    À confirmer auprès de l’administration avant publication. Les informations de
                    contact affichées ici sont des données de maquette.
                  </p>
                </div>

                <div className="space-y-4 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(18,59,99,0.04)]">
                  <h3 className="text-sm font-semibold text-[#002546]">Contacts &amp; bureaux</h3>
                  <div className="flex items-start gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eff4ff] text-[#00629f]">
                      <Phone className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-[#234871]">Standard DGI central</p>
                      <a
                        href="tel:+237222201800"
                        className="mt-1 block text-xs text-[#596b80] hover:text-[#00629f]"
                      >
                        +237 222 20 18 00
                      </a>
                      <p className="mt-1 text-[10px] text-[#7890aa]">
                        Coordonnée de maquette · à confirmer
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eff4ff] text-[#00629f]">
                      <Mail className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-[#234871]">Courriel de contact</p>
                      <a
                        href="mailto:contact@guc.cm"
                        className="mt-1 block text-xs text-[#00629f] hover:underline"
                      >
                        contact@guc.cm
                      </a>
                      <p className="mt-1 text-[10px] text-[#7890aa]">
                        Adresse de maquette · à confirmer
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eff4ff] text-[#00629f]">
                      <MapPin className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-[#234871]">Centres d’appui</p>
                      <p className="mt-1 text-xs leading-5 text-[#596b80]">
                        Yaoundé · MINFI
                        <br />
                        Douala · Akwa
                      </p>
                      <p className="mt-1 text-[10px] text-[#7890aa]">
                        Indications de maquette · à confirmer
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(18,59,99,0.04)]">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[#002546]">
                      <Server className="size-4 text-[#00629f]" aria-hidden="true" />
                      Statut des services
                    </h3>
                    <span className="rounded-full bg-[#fff4df] px-2 py-1 text-[9px] font-semibold text-[#815b16]">
                      Exemple statique
                    </span>
                  </div>
                  <div className="mt-3 space-y-3">
                    {[
                      'Portail contribuable',
                      'Services de paiement',
                      'Services de facturation',
                    ].map((service) => (
                      <div
                        key={service}
                        className="flex items-center justify-between gap-3 text-[11px]"
                      >
                        <span className="text-[#596b80]">{service}</span>
                        <span className="text-[#7890aa]">État non connecté</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 border-t border-[#edf0f5] pt-3 text-[10px] leading-4 text-[#7890aa]">
                    Les données de disponibilité en temps réel ne sont pas encore reliées.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </section>

        <section className="px-4 py-8 md:px-8 md:py-10">
          <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-5 rounded-xl border border-[#cbdcf3] bg-[#dce9ff] p-5 sm:flex-row sm:p-6">
            <div className="flex items-start gap-4">
              <span className="hidden size-12 shrink-0 items-center justify-center rounded-full bg-white text-[#234871] sm:flex">
                <Headphones className="size-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#00629f]">
                  Accompagnement
                </p>
                <h2 className="mt-1 text-lg font-bold leading-snug text-[#002546]">
                  Besoin d’un accompagnement personnalisé ?
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-[#596b80]">
                  Préparez votre demande de rendez-vous. La prise de rendez-vous en ligne n’est pas
                  encore activée dans cette maquette.
                </p>
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() =>
                  setAppointmentMessage(
                    'La prise de rendez-vous sera disponible lorsque le service sera connecté.',
                  )
                }
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#00629f] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#004a7a]"
              >
                <CalendarDays className="size-4" aria-hidden="true" />
                Planifier un rendez-vous
              </button>
              <a
                href="mailto:contact@guc.cm?subject=Demande%20de%20rendez-vous"
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#234871] hover:bg-[#f8f9ff]"
              >
                Contacter l’assistance <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </div>
            {appointmentMessage && (
              <p role="status" aria-live="polite" className="basis-full text-xs text-[#234871]">
                {appointmentMessage}
              </p>
            )}
          </div>
          <div className="mx-auto mt-2 max-w-[1440px]">
            <p className="text-[10px] text-[#7890aa]">
              Coordonnées de démonstration : vérifiez leur validité avant toute utilisation.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
