import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ClipboardList,
  Code2,
  Database,
  FileCheck2,
  Fingerprint,
  Globe,
  Headphones,
  Landmark,
  LockKeyhole,
  Menu,
  Monitor,
  Network,
  Server,
  ShieldCheck,
  Smartphone,
  Users,
  UserRound,
  Workflow,
  X,
  XCircle,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  DesktopLanguageSwitcher,
  MobileLanguageSwitcher,
} from '@/components/layout/mobile-language-switcher';

const PILLARS: {
  icon: LucideIcon;
  number: string;
  title: string;
  description: string;
  detail: string;
}[] = [
  {
    icon: ClipboardList,
    number: 'PILIER 01',
    title: 'Mission réglementaire',
    description:
      "Simplifier l'accomplissement des obligations déclaratives et contributives des personnes physiques et morales au Cameroun.",
    detail: 'Des téléprocédures accessibles et traçables',
  },
  {
    icon: Globe,
    number: 'PILIER 02',
    title: 'Vision Cameroun 2035',
    description:
      'Bâtir un écosystème économique sans rupture entre les entreprises, les administrations et le système bancaire.',
    detail: 'Un meilleur accès aux marchés et financements',
  },
  {
    icon: LockKeyhole,
    number: 'PILIER 03',
    title: 'Souveraineté numérique',
    description:
      'Protéger les données comptables et commerciales grâce à une infrastructure de confiance opérée au Cameroun.',
    detail: 'Confidentialité et intégrité des données',
  },
];

const OLD_PROCESS = [
  'Déplacements physiques et dossiers papier',
  'Saisies répétées entre plusieurs services',
  'Délais de traitement difficiles à anticiper',
  'Suivi fragmenté des paiements et justificatifs',
];

const GUC_PROCESS = [
  'Un espace numérique accessible à tout moment',
  'Des informations partagées entre les services habilités',
  'Un suivi clair des démarches et de leur avancement',
  'Des justificatifs centralisés dans un coffre sécurisé',
];

const LAYERS: {
  icon: LucideIcon;
  number: string;
  title: string;
  description: string;
  tags: string[];
}[] = [
  {
    icon: Monitor,
    number: '01',
    title: 'Usagers & accès sécurisé',
    description: 'Un point d’entrée pour les contribuables et leurs mandataires.',
    tags: ['Portail web', 'Mobile', 'Identité numérique'],
  },
  {
    icon: Server,
    number: '02',
    title: 'Plateforme centrale GUC',
    description: 'Les services fiscaux et les échanges pilotés par le MINFI.',
    tags: ['Services DGI', 'Données unifiées', 'Journalisation'],
  },
  {
    icon: Network,
    number: '03',
    title: 'Règlement interbancaire & Trésor',
    description: 'Des passerelles pour le règlement et la confirmation des opérations.',
    tags: ['BEAC SYGMA', 'Mobile Money', 'Trésor public'],
  },
  {
    icon: Workflow,
    number: '04',
    title: 'Marketplace SaaS connectée',
    description: 'Des outils de gestion compatibles avec les services du guichet.',
    tags: ['Éditeurs agréés', 'API ouvertes', 'Facturation'],
  },
];

const COMMITMENTS: {
  icon: LucideIcon;
  title: string;
  description: string;
  detail: string;
}[] = [
  {
    icon: BadgeCheck,
    title: 'Transparence & équité',
    description:
      'Des règles lisibles et un suivi traçable pour que chaque contribuable bénéficie des mêmes procédures.',
    detail: 'Procédures documentées',
  },
  {
    icon: Fingerprint,
    title: 'Sécurité des données',
    description:
      'Des contrôles d’accès et des mécanismes de protection adaptés aux informations fiscales.',
    detail: 'Protection à chaque étape',
  },
  {
    icon: Headphones,
    title: 'Proximité usagers',
    description:
      'Un accompagnement pensé pour guider les contribuables dans leurs démarches numériques.',
    detail: 'Assistance multicanale',
  },
  {
    icon: Code2,
    title: 'Innovation locale',
    description:
      'Des services numériques conçus pour les réalités des entreprises et administrations camerounaises.',
    detail: 'Un écosystème connecté',
  },
];

const PARTNERS = [
  { icon: Landmark, name: 'MINFI', description: 'Ministère des Finances' },
  { icon: Building2, name: 'DGI', description: 'Direction Générale des Impôts' },
  { icon: ClipboardList, name: 'DGDDI', description: 'Douanes' },
  { icon: ShieldCheck, name: 'ANTIC', description: 'Cybersécurité & confiance' },
  { icon: Network, name: 'BEAC', description: 'Banque des États de l’Afrique Centrale' },
  { icon: FileCheck2, name: 'ONECCA', description: 'Experts-comptables' },
];

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mx-auto mb-8 max-w-3xl text-center md:mb-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00629f]">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#002546] sm:text-3xl">{title}</h2>
      {description && (
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#596b80] sm:text-base">
          {description}
        </p>
      )}
    </div>
  );
}

function IconTile({ icon: Icon, className = '' }: { icon: LucideIcon; className?: string }) {
  return (
    <span
      className={`flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#dce9ff] text-[#123b63] ${className}`}
    >
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30]">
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
              aria-current="page"
              className="rounded-lg bg-[#dce9ff] px-3 py-2 text-sm font-semibold text-[#002546]"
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
              className="rounded-lg px-3 py-2 text-sm text-[#596b80] transition-colors hover:bg-[#eff4ff] hover:text-[#002546]"
            >
              FAQ &amp; Contact
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden lg:flex">
              <DesktopLanguageSwitcher href="/about" />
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
            <Link
              href="/login"
              aria-label="Accéder à mon compte"
              className="hidden size-9 items-center justify-center rounded-full bg-[#002546] text-white sm:inline-flex"
            >
              <UserRound className="size-4" aria-hidden="true" />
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
                <Link
                  href="/about"
                  aria-current="page"
                  className="rounded-lg bg-[#eff4ff] px-3 py-2.5 text-sm font-semibold text-[#002546]"
                >
                  À propos
                </Link>
                <Link
                  href="/features"
                  className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]"
                >
                  Fonctionnalités
                </Link>
                <Link
                  href="/marketplace"
                  className="rounded-lg px-3 py-2.5 text-sm hover:bg-[#eff4ff]"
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
                <MobileLanguageSwitcher href="/about" />
              </nav>
            </details>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-[#eff4ff] pb-10">
          <div className="pointer-events-none absolute -right-32 -top-32 size-96 rounded-full bg-[#76bbff]/20 blur-3xl" />
          <div className="pointer-events-none absolute -left-20 top-1/3 size-80 rounded-full bg-[#a6c9f9]/20 blur-3xl" />
          <div className="relative mx-auto max-w-[1440px] px-4 pt-7 md:px-8 md:pt-10">
            <nav
              aria-label="Fil d’Ariane"
              className="mb-6 flex items-center gap-2 text-xs text-[#596b80]"
            >
              <Link href="/" className="hover:text-[#00629f]">
                Accueil
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[#002546]" aria-current="page">
                À propos du GUC
              </span>
            </nav>

            <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_0.8fr] lg:gap-14">
              <div>
                <div className="mb-4 flex flex-wrap gap-2">
                  {['Institution publique', 'Stratégie nationale', 'Cameroun · CEMAC'].map(
                    (tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-[#cbdcf3] bg-white/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#234871]"
                      >
                        {tag}
                      </span>
                    ),
                  )}
                </div>
                <h1 className="max-w-3xl text-3xl font-bold leading-tight tracking-tight text-[#002546] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
                  L’infrastructure numérique au service de la transparence et de la compétitivité
                  économique du Cameroun.
                </h1>
                <p className="mt-5 max-w-3xl text-sm leading-6 text-[#43474e] sm:text-base sm:leading-7">
                  Sous la tutelle du Ministère des Finances (MINFI) et de la Direction Générale des
                  Impôts (DGI), le Guichet Unique du Contribuable simplifie et sécurise les
                  interactions fiscales des acteurs économiques.
                </p>
                <div className="mt-5 flex items-center gap-2 text-xs text-[#596b80]">
                  <span className="size-2 rounded-full bg-[#00629f]" />
                  Une plateforme nationale pensée pour les contribuables
                </div>
              </div>

              <aside className="rounded-xl border border-white/80 bg-white/85 p-5 shadow-[0_1px_8px_rgba(18,59,99,0.06)] backdrop-blur">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#596b80]">
                    Indicateurs de démonstration
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f5ed] px-2 py-1 text-[10px] font-semibold text-[#26734b]">
                    <span className="size-1.5 rounded-full bg-[#269b5a]" />
                    Plateforme active
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-[#f4f7fb] p-3">
                    <p className="text-xs text-[#596b80]">Disponibilité cible</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-[#002546]">99,98%</p>
                  </div>
                  <div className="rounded-lg bg-[#f4f7fb] p-3">
                    <p className="text-xs text-[#596b80]">Couverture régionale</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-[#002546]">10 / 10</p>
                  </div>
                  <div className="col-span-2 flex items-center gap-3 rounded-lg bg-[#dce9ff]/70 p-3">
                    <ShieldCheck className="size-5 shrink-0 text-[#00629f]" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-[#002546]">
                        Souveraineté des données
                      </p>
                      <p className="mt-0.5 text-xs text-[#596b80]">
                        Des services conçus pour un cadre de confiance national.
                      </p>
                    </div>
                  </div>
                </div>
              </aside>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                { icon: FileCheck2, value: '2024', label: 'Modernisation des services publics' },
                { icon: Globe, value: '10 / 10', label: 'Régions du Cameroun couvertes' },
                { icon: LockKeyhole, value: '100%', label: 'Priorité à la souveraineté numérique' },
              ].map(({ icon: Icon, value, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-3 rounded-xl border border-white/80 bg-white/80 p-4"
                >
                  <IconTile icon={Icon} />
                  <div>
                    <p className="text-lg font-bold tabular-nums text-[#002546]">{value}</p>
                    <p className="text-xs leading-5 text-[#596b80]">{label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto max-w-[1440px]">
            <SectionHeading
              eyebrow="Engagements républicains"
              title="Mission, vision & piliers stratégiques"
              description="Une démarche de modernisation des services fiscaux alignée sur les priorités nationales de développement."
            />
            <div className="grid gap-4 md:grid-cols-3">
              {PILLARS.map(({ icon: Icon, number, title, description, detail }) => (
                <article
                  key={title}
                  className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(18,59,99,0.04)] transition-shadow hover:shadow-[0_4px_12px_rgba(18,59,99,0.08)] md:p-6"
                >
                  <div className="flex items-center justify-between">
                    <IconTile icon={Icon} />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7890aa]">
                      {number}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-[#002546]">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#596b80]">{description}</p>
                  <div className="mt-5 border-t border-[#e8edf4] pt-4 text-xs font-medium text-[#234871]">
                    {detail} <ArrowRight className="ml-1 inline size-3.5" aria-hidden="true" />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#eff4ff] px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto max-w-[1440px]">
            <SectionHeading
              eyebrow="L’usager au centre"
              title="Une démarche simplifiée, de bout en bout"
              description="Le GUC rapproche les démarches fiscales des contribuables et rend leur suivi plus lisible."
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <article className="rounded-xl border border-[#e2e8f0] bg-white p-5 md:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-[#fff0ef] text-[#c44740]">
                    <XCircle className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#c44740]">
                      Modèle traditionnel
                    </p>
                    <h3 className="font-semibold text-[#002546]">Avant le guichet unique</h3>
                  </div>
                </div>
                <ul className="mt-5 space-y-3">
                  {OLD_PROCESS.map((item) => (
                    <li key={item} className="flex gap-2.5 text-sm leading-5 text-[#596b80]">
                      <XCircle
                        className="mt-0.5 size-4 shrink-0 text-[#d64545]"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
              <article className="rounded-xl border border-[#cbdcf3] bg-white p-5 shadow-[0_2px_8px_rgba(18,59,99,0.05)] md:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-[#e8f5ed] text-[#26734b]">
                    <CheckCircle2 className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#26734b]">
                      Guichet Unique du Contribuable
                    </p>
                    <h3 className="font-semibold text-[#002546]">Une expérience unifiée</h3>
                  </div>
                </div>
                <ul className="mt-5 space-y-3">
                  {GUC_PROCESS.map((item) => (
                    <li key={item} className="flex gap-2.5 text-sm leading-5 text-[#596b80]">
                      <CheckCircle2
                        className="mt-0.5 size-4 shrink-0 text-[#269b5a]"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto max-w-[1440px]">
            <SectionHeading
              eyebrow="Architecture fonctionnelle"
              title="Un écosystème connecté autour du GUC"
              description="Une infrastructure en plusieurs couches reliant les contribuables, les administrations et les services de paiement."
            />
            <div className="space-y-3">
              {LAYERS.map(({ icon: Icon, number, title, description, tags }, index) => (
                <div key={number}>
                  <article
                    className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                      index === LAYERS.length - 1
                        ? 'border-[#123b63] bg-[#002546] text-white shadow-md'
                        : 'border-[#e2e8f0] bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                          index === LAYERS.length - 1
                            ? 'bg-white/10 text-[#d2e4ff]'
                            : 'bg-[#dce9ff] text-[#123b63]'
                        }`}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                          index === LAYERS.length - 1
                            ? 'bg-white/10 text-white'
                            : 'bg-[#f4f7fb] text-[#234871]'
                        }`}
                      >
                        {number}
                      </span>
                      <div>
                        <p
                          className={`text-[10px] font-semibold uppercase tracking-wide ${
                            index === LAYERS.length - 1 ? 'text-[#a6c9f9]' : 'text-[#7890aa]'
                          }`}
                        >
                          Couche {number}
                        </p>
                        <h3
                          className={`text-sm font-semibold ${
                            index === LAYERS.length - 1 ? 'text-white' : 'text-[#002546]'
                          }`}
                        >
                          {title}
                        </h3>
                        <p
                          className={`mt-0.5 text-xs ${
                            index === LAYERS.length - 1 ? 'text-[#d2e4ff]' : 'text-[#596b80]'
                          }`}
                        >
                          {description}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className={`rounded-md px-2 py-1 text-[10px] font-medium ${
                            index === LAYERS.length - 1
                              ? 'bg-white/10 text-[#eaf1ff]'
                              : 'bg-[#eff4ff] text-[#234871]'
                          }`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </article>
                  {index < LAYERS.length - 1 && (
                    <div className="flex h-6 items-center justify-center text-[#91a4ba]">
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#eff4ff] px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto grid w-full min-w-0 max-w-[1440px] items-center gap-8 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00629f]">
                Innovation fiscale
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#002546] sm:text-3xl">
                Des logiciels connectés à la plateforme publique
              </h2>
              <p className="mt-4 text-sm leading-6 text-[#596b80]">
                La marketplace met en relation les entreprises et des éditeurs de solutions de
                gestion compatibles avec les services du GUC.
              </p>
              <p className="mt-3 text-sm leading-6 text-[#596b80]">
                Les échanges automatisés limitent les ressaisies et aident les entreprises à
                préparer leurs opérations comptables et fiscales depuis leurs outils habituels.
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#dce4ef] bg-white p-4">
                  <FileCheck2 className="size-5 text-[#00629f]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#002546]">Moins de ressaisies</h3>
                  <p className="mt-1 text-xs leading-5 text-[#596b80]">
                    Les outils compatibles facilitent la circulation des informations.
                  </p>
                </div>
                <div className="rounded-xl border border-[#dce4ef] bg-white p-4">
                  <Fingerprint className="size-5 text-[#00629f]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#002546]">Échanges maîtrisés</h3>
                  <p className="mt-1 text-xs leading-5 text-[#596b80]">
                    Les intégrations s’appuient sur des accès et flux contrôlés.
                  </p>
                </div>
              </div>
              <Link
                href="/marketplace"
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#00629f] hover:text-[#004a7a]"
              >
                Découvrir la marketplace <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="min-w-0 rounded-2xl border border-[#dce4ef] bg-white p-4 shadow-[0_4px_16px_rgba(18,59,99,0.08)] sm:p-5">
              <div className="flex items-center justify-between border-b border-[#e8edf4] pb-4">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-[#002546] text-white">
                    <Database className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#002546]">Éditeurs partenaires</p>
                    <p className="text-[11px] text-[#7890aa]">Catalogue de démonstration</p>
                  </div>
                </div>
                <span className="rounded-md bg-[#e8f5ed] px-2 py-1 text-[10px] font-semibold text-[#26734b]">
                  Connecté
                </span>
              </div>
              <div className="space-y-3 pt-4">
                {[
                  {
                    icon: Building2,
                    name: 'NovaBooks Cloud ERP',
                    category: 'Comptabilité & facturation',
                    status: 'Certifié',
                  },
                  {
                    icon: Database,
                    name: 'StockPilot Distribution',
                    category: 'Stocks & opérations',
                    status: 'Disponible',
                  },
                  {
                    icon: Smartphone,
                    name: 'ComptaCEMAC Mobile',
                    category: 'Gestion simplifiée',
                    status: 'Disponible',
                  },
                ].map(({ icon: Icon, name, category, status }) => (
                  <div
                    key={name}
                    className="flex items-center gap-3 rounded-lg border border-[#e8edf4] p-3"
                  >
                    <IconTile icon={Icon} className="size-9 rounded-md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#002546]">{name}</p>
                      <p className="mt-0.5 text-xs text-[#7890aa]">{category}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-[#eff4ff] px-2 py-1 text-[10px] font-medium text-[#234871]">
                      {status}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#f4f7fb] px-3 py-2.5 text-xs text-[#596b80]">
                <Network className="size-4 shrink-0 text-[#00629f]" aria-hidden="true" />
                Des intégrations conçues pour simplifier les démarches.
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto max-w-[1440px]">
            <SectionHeading
              eyebrow="Éthique publique"
              title="Les engagements d’excellence du GUC"
              description="Chaque service est pensé autour de la confiance, de la sécurité et de l’accompagnement des usagers."
            />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {COMMITMENTS.map(({ icon: Icon, title, description, detail }) => (
                <article
                  key={title}
                  className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(18,59,99,0.04)]"
                >
                  <IconTile icon={Icon} />
                  <h3 className="mt-4 text-base font-semibold text-[#002546]">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#596b80]">{description}</p>
                  <p className="mt-4 border-t border-[#e8edf4] pt-3 text-xs font-medium text-[#234871]">
                    {detail}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#eff4ff] px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto max-w-[1440px]">
            <SectionHeading
              eyebrow="Tutelle & alliances"
              title="Autorités et partenaires de confiance"
              description="Le GUC s’inscrit dans l’action des institutions publiques camerounaises et de ses partenaires régionaux."
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {PARTNERS.map(({ icon: Icon, name, description }) => (
                <div
                  key={name}
                  className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-white bg-white px-3 py-4 text-center shadow-[0_1px_3px_rgba(18,59,99,0.04)]"
                >
                  <Icon className="size-5 text-[#234871]" aria-hidden="true" />
                  <p className="mt-2 text-sm font-bold text-[#002546]">{name}</p>
                  <p className="mt-1 text-[10px] leading-4 text-[#7890aa]">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 py-12 md:px-8 md:py-16">
          <div className="mx-auto grid max-w-[1440px] overflow-hidden rounded-2xl bg-[#002546] text-white shadow-[0_8px_24px_rgba(18,59,99,0.14)] lg:grid-cols-[1.05fr_0.95fr]">
            <div className="p-6 sm:p-9">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a6c9f9]">
                Une équipe au service du numérique public
              </p>
              <h2 className="mt-3 max-w-xl text-2xl font-bold tracking-tight sm:text-3xl">
                Une infrastructure humaine et technologique au Cameroun
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-[#d2e4ff]">
                Le guichet s’appuie sur des équipes pluridisciplinaires et des services numériques
                conçus pour accompagner les contribuables partout dans le pays.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-xs text-[#eaf1ff]">
                <span className="inline-flex items-center gap-2">
                  <Building2 className="size-4 text-[#a6c9f9]" aria-hidden="true" />
                  Yaoundé &amp; Douala
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="size-4 text-[#a6c9f9]" aria-hidden="true" />
                  Services suivis
                </span>
                <span className="inline-flex items-center gap-2">
                  <Users className="size-4 text-[#a6c9f9]" aria-hidden="true" />
                  Accompagnement des usagers
                </span>
              </div>
            </div>
            <div className="relative min-h-64 overflow-hidden bg-[#123b63] p-5 sm:p-8">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(118,187,255,0.32),transparent_55%),linear-gradient(135deg,#123b63,#001c37)]" />
              <div className="relative flex h-full min-h-56 flex-col justify-between rounded-xl border border-white/15 bg-white/5 p-4 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#eaf1ff]">
                    <span className="size-2 rounded-full bg-[#69d49a]" />
                    Supervision des services
                  </span>
                  <span className="flex size-8 items-center justify-center rounded-lg bg-white/10 text-[#a6c9f9]">
                    <Activity className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: '10', label: 'Régions' },
                    { value: '24/7', label: 'Services' },
                    { value: '1', label: 'Guichet' },
                  ].map(({ value, label }) => (
                    <div key={label} className="rounded-lg border border-white/10 bg-white/5 p-3">
                      <p className="text-lg font-bold tabular-nums text-white">{value}</p>
                      <p className="mt-1 text-[10px] text-[#b8cce4]">{label}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#001c37]/60 px-3 py-2.5 text-xs">
                  <span className="text-[#d2e4ff]">Portail contribuable</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#9be0b8]">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    Opérationnel
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 pb-12 md:px-8 md:pb-16">
          <div className="mx-auto max-w-[1440px] rounded-2xl border border-[#cbdcf3] bg-gradient-to-br from-[#dce9ff] to-[#eff4ff] px-5 py-10 text-center sm:px-10">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#00629f]">
              Rejoindre le guichet unique
            </p>
            <h2 className="mx-auto mt-2 max-w-2xl text-2xl font-bold tracking-tight text-[#002546] sm:text-3xl">
              Prenez part à la nouvelle ère de la fiscalité d’entreprise au Cameroun
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#596b80]">
              Découvrez les services disponibles et choisissez le parcours adapté à votre activité.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#00629f] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#004a7a]"
              >
                Créer un compte <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/marketplace"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#c3d3e8] bg-white px-5 py-2.5 text-sm font-semibold text-[#002546] transition-colors hover:bg-[#f8f9ff]"
              >
                Explorer les services <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e2e8f0] bg-[#f1f5fb] px-4 py-8 md:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-2 font-semibold text-[#002546]"
              >
                <span className="flex size-8 items-center justify-center rounded-md bg-[#002546] text-white">
                  <Landmark className="size-4" aria-hidden="true" />
                </span>
                GUC Cameroun
              </Link>
              <p className="mt-3 max-w-xs text-xs leading-5 text-[#596b80]">
                Guichet Unique du Contribuable, au service d’une fiscalité plus accessible et
                connectée.
              </p>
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
                    À propos
                  </Link>
                </li>
                <li>
                  <Link href="/marketplace" className="hover:text-[#00629f]">
                    Marketplace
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
                  <Link href="/marketplace" className="hover:text-[#00629f]">
                    Services disponibles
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
                  <a href="tel:8200" className="hover:text-[#00629f]">
                    Contacter un conseiller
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
    </div>
  );
}
