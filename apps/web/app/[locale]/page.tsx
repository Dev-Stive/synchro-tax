import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  BookOpen,
  Boxes,
  Calculator,
  Check,
  CheckCircle2,
  CircleHelp,
  FileCheck,
  FileText,
  FolderOpen,
  Headphones,
  Landmark,
  LockKeyhole,
  Menu,
  PlayCircle,
  Receipt,
  ShieldCheck,
  Smartphone,
  Star,
  UserRound,
  WalletCards,
  Workflow,
  X,
} from 'lucide-react';

import { Link, redirect } from '@/i18n/navigation';
import {
  DesktopLanguageSwitcher,
  MobileLanguageSwitcher,
} from '@/components/layout/mobile-language-switcher';
import { getSession } from '@/lib/auth/session';
import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';

const FEATURES: { icon: LucideIcon; title: string; description: string; action: string }[] = [
  {
    icon: BookOpen,
    title: 'Gestion comptable SYSCOHADA',
    description:
      'Intégration du plan comptable OHADA et génération des liasses fiscales DSF au format homologué DGI.',
    action: 'Conformité OHADA',
  },
  {
    icon: Receipt,
    title: 'Facturation certifiée SIF-DGI',
    description:
      "Factures avec QR code infalsifiable et horodatage d'État pour sécuriser vos droits à déduction TVA.",
    action: 'Module SIF Direct',
  },
  {
    icon: Calculator,
    title: 'Déclarations fiscales',
    description:
      'Calcul de la TVA, des acomptes IS et du précompte, avec émission de vos avis d’imposition.',
    action: 'Télé-déclaration en un clic',
  },
  {
    icon: Banknote,
    title: 'Règlements et télépaiements',
    description:
      'Paiement sécurisé via BEAC SYGMA et Mobile Money, avec quittance officielle dès validation.',
    action: 'Passerelle BEAC SYGMA',
  },
  {
    icon: FolderOpen,
    title: 'Coffre-fort et documents',
    description:
      'Accédez à vos attestations, quittances et relevés fiscaux archivés dans un espace sécurisé.',
    action: 'Coffre-fort ANTIC',
  },
  {
    icon: Boxes,
    title: 'Écosystème SaaS et marketplace',
    description:
      'Connectez vos logiciels de gestion certifiés à la plateforme fiscale gouvernementale.',
    action: 'Catalogue de logiciels',
  },
];

const STEPS: {
  icon: LucideIcon;
  number: string;
  title: string;
  description: string;
  detail: string;
}[] = [
  {
    icon: BadgeCheck,
    number: '01',
    title: 'Créez votre compte',
    description: 'Renseignez votre NIU et vérifiez votre identité avec un code sécurisé.',
    detail: 'Vérification DGI instantanée',
  },
  {
    icon: WalletCards,
    number: '02',
    title: 'Connectez vos moyens de paiement',
    description: 'Associez votre compte professionnel BEAC SYGMA ou votre compte Mobile Money.',
    detail: 'Paiement certifié',
  },
  {
    icon: FileCheck,
    number: '03',
    title: 'Déclarez et facturez',
    description: 'Émettez vos factures normalisées et transmettez vos déclarations en ligne.',
    detail: 'Calcul fiscal en direct',
  },
  {
    icon: Workflow,
    number: '04',
    title: 'Étendez votre espace',
    description: 'Activez des logiciels SaaS compatibles pour connecter vos outils de gestion.',
    detail: 'Interopérabilité simplifiée',
  },
];

const PRODUCTS = [
  {
    icon: Landmark,
    badge: 'Certifié DGI Gold',
    name: 'NovaBooks ERP v4.2',
    category: 'Comptabilité générale, DSF XML et facturation SIF',
    description:
      'Le standard comptable OHADA pour les entreprises camerounaises. Générez votre DSF et transmettez vos écritures au GUC.',
    price: '25 000 FCFA',
  },
  {
    icon: Boxes,
    badge: 'Certifié Logistique',
    name: 'StockPilot Pro v3.8',
    category: 'Gestion des stocks multi-dépôts et douanes',
    description:
      'Supervisez vos marchandises, anticipez les ruptures et valorisez vos inventaires selon le SYSCOHADA.',
    price: '20 000 FCFA',
  },
  {
    icon: UserRound,
    badge: 'Certifié CNPS',
    name: 'PayRoll Cameroun',
    category: 'Paie conforme au Code du travail et DIPE',
    description:
      'Automatisez vos bulletins, cotisations CNPS et fichiers DIPE mensuels prêts pour téléversement.',
    price: '18 000 FCFA',
  },
];

const METRICS = [
  { value: '18 500+', label: 'Entreprises camerounaises actives' },
  { value: '100%', label: 'Conformité légale MINFI / DGI', accent: true },
  { value: '99,98%', label: 'Disponibilité des passerelles' },
  { value: '0 FCFA', label: 'Frais de tenue de compte fiscal', accent: true },
];

const TESTIMONIALS = [
  {
    quote:
      'La fin des retards de déclaration et une visibilité parfaite sur nos quitus fiscaux. Notre direction financière pilote désormais les déclarations de quatre filiales depuis un seul tableau de bord.',
    initials: 'JM',
    name: 'M. Jean-Paul Mbarga',
    role: 'DAF · Société Forestière du Cameroun SA',
  },
  {
    quote:
      "Le télépaiement direct BEAC nous a fait économiser des heures de démarches. La génération de l'Attestation de Non-Redevance en ligne est un vrai atout.",
    initials: 'SE',
    name: 'Mme Sophie Ebanda',
    role: 'Directrice générale · Douala Logistique Express',
  },
  {
    quote:
      'La facturation normalisée avec QR code SIF et le raccordement avec NovaBooks sont devenus indispensables pour notre PME.',
    initials: 'IB',
    name: 'M. Ibrahim Bello',
    role: 'Fondateur · Bâtisseurs Réunis SARL',
  },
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
    <div className="mx-auto mb-10 max-w-3xl text-center md:mb-12">
      <p className="text-primary text-xs font-semibold uppercase tracking-[0.12em]">{eyebrow}</p>
      <h2 className="text-foreground mt-2 text-3xl font-bold md:text-4xl">{title}</h2>
      {description && (
        <p className="text-muted-foreground mt-4 text-base leading-7">{description}</p>
      )}
    </div>
  );
}

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) return null;

  let organizationId: string | undefined;
  try {
    const session = await getSession();
    organizationId = session?.organizations?.[0]?.id;
  } catch {
    // An unavailable session should not prevent access to the public homepage.
  }

  if (organizationId) {
    redirect({ href: `/o/${organizationId}/dashboard`, locale });
  }

  return (
    <div className="bg-background min-h-screen">
      <header className="border-border bg-background/95 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3"
            aria-label="GUC Cameroun, accueil"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#002546] text-white">
              <Landmark className="size-6" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="text-foreground flex items-center gap-2 text-base font-bold">
                GUC{' '}
                <span className="bg-secondary text-secondary-foreground rounded px-1.5 py-0.5 text-[10px]">
                  MINFI / DGI
                </span>
              </span>
              <span className="text-muted-foreground hidden text-xs sm:block">
                Guichet Unique du Contribuable · Cameroun
              </span>
            </span>
          </Link>

          <nav aria-label="Navigation principale" className="hidden items-center gap-1 xl:flex">
            <a
              className="bg-secondary text-secondary-foreground rounded-md px-4 py-2 text-sm font-medium"
              href="#accueil"
              aria-current="page"
            >
              Accueil
            </a>
            <Link
              className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-md px-4 py-2 text-sm"
              href="/about"
            >
              À propos
            </Link>
            <Link
              className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-md px-4 py-2 text-sm"
              href="/features"
            >
              Fonctionnalités
            </Link>
            <Link
              className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-md px-4 py-2 text-sm"
              href="/marketplace"
            >
              Marketplace
            </Link>
            <Link
              className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-md px-4 py-2 text-sm"
              href="/support"
            >
              FAQ &amp; Contact
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden xl:flex">
              <DesktopLanguageSwitcher href="/" />
            </div>
            <Link
              className="text-foreground hover:bg-muted hidden rounded-md px-3 py-2 text-sm font-medium sm:inline-flex"
              href="/login"
            >
              Se connecter
            </Link>
            <Link
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-3 py-2 text-xs font-semibold sm:px-4 sm:text-sm"
              href="/register"
            >
              Créer un compte
            </Link>
            <details className="group relative xl:hidden">
              <summary
                aria-label="Ouvrir ou fermer le menu de navigation"
                className="flex size-10 cursor-pointer list-none items-center justify-center rounded-lg border border-[#e2e8f0] text-[#002546] hover:bg-[#eff4ff] [&::-webkit-details-marker]:hidden"
              >
                <Menu className="size-5 group-open:hidden" aria-hidden="true" />
                <X className="hidden size-5 group-open:block" aria-hidden="true" />
              </summary>
              <nav
                aria-label="Navigation mobile"
                className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-56 flex-col gap-1 rounded-lg border border-[#e2e8f0] bg-white p-2 shadow-[0_8px_24px_rgba(18,59,99,0.14)]"
              >
                <a
                  className="rounded-md px-3 py-2.5 text-sm font-medium text-[#002546] hover:bg-[#eff4ff]"
                  href="#accueil"
                >
                  Accueil
                </a>
                <Link
                  className="rounded-md px-3 py-2.5 text-sm text-[#43474e] hover:bg-[#eff4ff]"
                  href="/about"
                >
                  À propos
                </Link>
                <Link
                  className="rounded-md px-3 py-2.5 text-sm text-[#43474e] hover:bg-[#eff4ff]"
                  href="/features"
                >
                  Fonctionnalités
                </Link>
                <Link
                  className="rounded-md px-3 py-2.5 text-sm text-[#43474e] hover:bg-[#eff4ff]"
                  href="/marketplace"
                >
                  Marketplace
                </Link>
                <Link
                  className="rounded-md px-3 py-2.5 text-sm text-[#43474e] hover:bg-[#eff4ff]"
                  href="/support"
                >
                  FAQ &amp; Contact
                </Link>
                <div className="my-1 border-t border-[#e2e8f0]" />
                <Link
                  className="rounded-md px-3 py-2.5 text-sm text-[#43474e] hover:bg-[#eff4ff]"
                  href="/login"
                >
                  Se connecter
                </Link>
                <MobileLanguageSwitcher href="/" />
              </nav>
            </details>
            <Link
              className="hidden size-10 items-center justify-center rounded-lg bg-[#002546] text-white sm:inline-flex"
              href="/login"
              aria-label="Accéder à mon compte"
              title="Accéder à mon compte"
            >
              <UserRound className="size-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section
          id="accueil"
          className="overflow-hidden bg-gradient-to-b from-[#f8f9ff] via-[#eff4ff] to-[#f8f9ff] px-4 pb-16 pt-16 md:px-6 md:pb-24 md:pt-20"
        >
          <div className="mx-auto max-w-[1440px]">
            <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-[#dce9ff] px-4 py-2 text-[11px] font-semibold uppercase text-[#002546] sm:text-xs">
                <span className="size-2 shrink-0 rounded-full bg-[#00629f]" />
                <span>Portail officiel du Cameroun · MINFI &amp; DGI</span>
              </div>
              <h1 className="mt-7 max-w-5xl text-3xl font-bold leading-tight text-[#002546] sm:text-4xl md:text-[44px] md:leading-[1.18]">
                La plateforme unifiée pour piloter votre entreprise et sécuriser vos obligations
                fiscales
              </h1>
              <p className="text-muted-foreground mt-5 max-w-4xl text-base leading-7 md:text-lg">
                Centralisez votre comptabilité, facturation certifiée SIF-DGI, déclarations d’impôts
                et télépaiements sécurisés BEAC SYGMA au sein d’un guichet unique moderne et
                intuitif.
              </p>
              <div className="mt-7 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
                <Link
                  className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-6 py-3 text-sm font-semibold shadow-sm"
                  href="/register"
                >
                  Commencer maintenant <ArrowRight className="size-5" aria-hidden="true" />
                </Link>
                <a
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-white px-6 py-3 text-sm font-semibold text-[#002546] shadow-sm hover:bg-[#eff4ff]"
                  href="#features"
                >
                  <PlayCircle className="text-primary size-5" aria-hidden="true" /> Découvrir la
                  plateforme
                </a>
              </div>
              <div className="text-muted-foreground mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="text-primary size-4" aria-hidden="true" /> Conforme CGI
                  2025
                </span>
                <span className="hidden text-[#c3c6cf] sm:inline" aria-hidden="true">
                  •
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <LockKeyhole className="text-primary size-4" aria-hidden="true" /> Chiffrement
                  ANTIC
                </span>
                <span className="hidden text-[#c3c6cf] sm:inline" aria-hidden="true">
                  •
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="text-primary size-4" aria-hidden="true" /> 0 FCFA de
                  frais cachés
                </span>
              </div>
            </div>

            <div className="mx-auto mt-12 max-w-5xl overflow-hidden rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_12px_32px_-12px_rgba(18,59,99,0.18)] md:mt-16 md:p-6">
              <div className="-mx-4 -mt-4 mb-5 flex flex-wrap items-center justify-between gap-3 bg-[#eff4ff] px-4 py-3 md:-mx-6 md:-mt-6 md:px-6">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[#43474e] sm:text-xs">
                  <span className="size-2.5 rounded-full bg-[#ba1a1a]" />
                  <span className="size-2.5 rounded-full bg-[#76bbff]" />
                  <span className="size-2.5 rounded-full bg-[#00629f]" />
                  <span className="ml-1">Console contribuable · NIU M021912984189K</span>
                </div>
                <div className="flex flex-wrap gap-2 text-[10px] font-semibold sm:text-xs">
                  <span className="rounded bg-[#dce9ff] px-2 py-1 text-[#002546]">
                    Exercice fiscal 2025
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-[#dce9ff] px-2 py-1 text-[#004a7a]">
                    <span className="size-1.5 rounded-full bg-[#00629f]" /> SIF connecté
                  </span>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="flex min-h-40 flex-col justify-between rounded-lg bg-[#eff4ff] p-4">
                  <div className="flex items-start justify-between gap-2 text-[10px] font-semibold uppercase text-[#43474e]">
                    <span>Déclaration TVA janvier</span>
                    <span className="rounded bg-[#d3e4fe] px-1.5 py-1 text-[#002546]">
                      Échéance 15 fév.
                    </span>
                  </div>
                  <div className="my-3">
                    <p className="text-xl font-bold tabular-nums text-[#002546]">
                      14 820 450{' '}
                      <span className="text-muted-foreground text-xs font-normal">FCFA</span>
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#00629f]">
                      <Check className="size-4" aria-hidden="true" /> Pré-remplie automatiquement
                    </p>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#d3e4fe]">
                    <div className="h-full w-[85%] rounded-full bg-[#00629f]" />
                  </div>
                </div>
                <div className="flex min-h-40 flex-col justify-between rounded-lg bg-[#eff4ff] p-4">
                  <div className="flex items-start justify-between gap-2 text-[10px] font-semibold uppercase text-[#43474e]">
                    <span>Facturation normalisée SIF</span>
                    <span className="rounded bg-[#d3e4fe] px-1.5 py-1 text-[#002546]">
                      En direct
                    </span>
                  </div>
                  <div className="my-3">
                    <p className="text-xl font-bold tabular-nums text-[#002546]">
                      1 284{' '}
                      <span className="text-muted-foreground text-xs font-normal">
                        factures émises
                      </span>
                    </p>
                    <p className="text-muted-foreground mt-1 flex items-center gap-1 text-xs">
                      <Receipt className="text-primary size-4" aria-hidden="true" /> Horodatage
                      cryptographique DGI
                    </p>
                  </div>
                  <div className="flex justify-between text-[10px] font-medium text-[#43474e]">
                    <span>Rejet SIF : 0,00 %</span>
                    <span className="text-primary font-semibold">100 % validé</span>
                  </div>
                </div>
                <div className="flex min-h-40 flex-col justify-between rounded-lg bg-[#eff4ff] p-4">
                  <div className="flex items-start justify-between gap-2 text-[10px] font-semibold uppercase text-[#43474e]">
                    <span>Attestation non-redevance</span>
                    <span className="rounded bg-[#d3e4fe] px-1.5 py-1 text-[#002546]">Valide</span>
                  </div>
                  <div className="my-3">
                    <p className="flex items-center gap-2 text-lg font-bold text-[#002546]">
                      ANR active <BadgeCheck className="text-primary size-5" aria-hidden="true" />
                    </p>
                    <p className="text-muted-foreground mt-1 text-xs">Expire le 31 mars 2025</p>
                  </div>
                  <button
                    className="flex min-h-9 items-center justify-center gap-2 rounded bg-[#dce9ff] px-3 text-xs font-semibold text-[#002546]"
                    type="button"
                  >
                    <FileText className="size-4" aria-hidden="true" /> Télécharger la quittance
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#dce9ff] px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="mr-1 font-bold uppercase text-[#002546]">
                    Passerelles actives :
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded bg-white px-2 py-1 text-[#172b4d]">
                    <Landmark className="text-primary size-4" aria-hidden="true" /> BEAC SYGMA
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded bg-white px-2 py-1 text-[#172b4d]">
                    <Smartphone className="text-primary size-4" aria-hidden="true" /> Orange Money
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded bg-white px-2 py-1 text-[#172b4d]">
                    <Smartphone className="text-primary size-4" aria-hidden="true" /> MTN MoMo
                  </span>
                </div>
                <span className="text-muted-foreground inline-flex items-center gap-2 text-xs">
                  <span className="size-2 rounded-full bg-[#00629f]" /> Synchronisation DGI active
                </span>
              </div>
            </div>
          </div>
        </section>

        <section id="about" className="bg-white px-4 py-16 md:px-6 md:py-20">
          <div className="mx-auto max-w-[1440px]">
            <div className="mb-8 max-w-3xl">
              <p className="text-primary text-xs font-semibold uppercase tracking-[0.12em]">
                Une nouvelle ère administrative
              </p>
              <h2 className="text-foreground mt-2 text-3xl font-bold md:text-4xl">
                Pourquoi le Guichet Unique du Contribuable ?
              </h2>
              <p className="text-muted-foreground mt-4 text-base leading-7">
                Le GUC rassemble les démarches fiscales et comptables dans une infrastructure
                numérique sécurisée, conçue pour les entreprises camerounaises.
              </p>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-xl bg-[#eff4ff] p-6 md:p-8">
                <div className="mb-6 flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-lg bg-[#dce9ff] text-[#43474e]">
                    <CircleHelp className="size-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-foreground font-semibold">
                      Les défis des démarches traditionnelles
                    </h3>
                    <p className="text-muted-foreground text-sm">
                      Des processus fragmentés et contraignants
                    </p>
                  </div>
                </div>
                <ul className="space-y-4">
                  {[
                    [
                      'Files d’attente physiques',
                      'Déplacements répétés pour déposer les documents et retirer les quittances.',
                    ],
                    [
                      'Déclarations papier',
                      'Saisies manuelles et risques d’erreurs dans vos démarches fiscales.',
                    ],
                    [
                      'Pénalités de retard',
                      'Des échéances difficiles à suivre sans calendrier centralisé.',
                    ],
                    [
                      'Rapprochements laborieux',
                      'Des opérations bancaires isolées et des échanges qui s’accumulent.',
                    ],
                  ].map(([title, description]) => (
                    <li className="flex items-start gap-3" key={title}>
                      <span className="mt-0.5 text-lg text-[#ba1a1a]" aria-hidden="true">
                        ×
                      </span>
                      <div>
                        <p className="text-foreground text-sm font-semibold">{title}</p>
                        <p className="text-muted-foreground mt-0.5 text-sm leading-6">
                          {description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-6 rounded-md bg-[#e5eeff] p-3 text-center text-xs font-medium text-[#43474e]">
                  Jusqu’à 42 heures de gestion administrative par mois
                </p>
              </div>
              <div className="flex flex-col rounded-xl bg-[#002546] p-6 text-white md:p-8">
                <div className="mb-6 flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-lg bg-white/10 text-[#76bbff]">
                    <CheckCircle2 className="size-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold">La solution Guichet Unique GUC</h3>
                    <p className="text-sm text-[#a6c9f9]">Une infrastructure numérique unifiée</p>
                  </div>
                </div>
                <ul className="space-y-4">
                  {[
                    [
                      'Tout en ligne',
                      'Réalisez vos opérations depuis votre bureau ou votre téléphone, à tout moment.',
                    ],
                    [
                      'Calcul fiscal automatisé',
                      'Préparez vos opérations avec des règles adaptées aux référentiels locaux.',
                    ],
                    [
                      'Télépaiement sécurisé',
                      'Réglez vos obligations et retrouvez vos justificatifs dans un seul espace.',
                    ],
                    [
                      'Archivage numérique',
                      'Conservez vos documents et consultez votre historique en toute simplicité.',
                    ],
                  ].map(([title, description]) => (
                    <li className="flex items-start gap-3" key={title}>
                      <CheckCircle2
                        className="mt-0.5 size-5 shrink-0 text-[#76bbff]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-semibold">{title}</p>
                        <p className="mt-0.5 text-sm leading-6 text-[#d3e4fe]">{description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-auto rounded-md bg-white/10 p-3 text-center text-xs font-medium text-[#d3e4fe]">
                  Des formalités accessibles en quelques étapes
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="bg-[#eff4ff] px-4 py-16 md:px-6 md:py-20">
          <div className="mx-auto max-w-[1440px]">
            <SectionHeading
              eyebrow="Fonctionnalités centrales"
              title="Les piliers de l’écosystème GUC"
              description="Des outils connectés pour fluidifier et fiabiliser la vie financière des entreprises au Cameroun."
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description, action }) => (
                <article
                  className="flex min-h-60 flex-col rounded-lg bg-white p-5 shadow-[0_1px_3px_rgba(18,59,99,0.05)] transition-shadow hover:shadow-md md:p-6"
                  key={title}
                >
                  <span className="text-primary flex size-12 items-center justify-center rounded-lg bg-[#dce9ff]">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-semibold text-[#002546]">{title}</h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-6">{description}</p>
                  <span className="text-primary mt-auto inline-flex items-center gap-2 pt-5 text-sm font-semibold">
                    {action}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-white px-4 py-16 md:px-6 md:py-20">
          <div className="mx-auto max-w-[1440px]">
            <SectionHeading
              eyebrow="Processus simplifié"
              title="Comment fonctionne le Guichet Unique ?"
              description="Démarrez en toute conformité en quelques étapes transparentes et sécurisées."
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ icon: Icon, number, title, description, detail }) => (
                <article
                  className="flex min-h-60 flex-col rounded-lg bg-[#eff4ff] p-5 md:p-6"
                  key={number}
                >
                  <div className="mb-5 flex items-center justify-between">
                    <span className="text-primary text-3xl font-bold tabular-nums">{number}</span>
                    <Icon className="size-6 text-[#002546]" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-[#002546]">{title}</h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-6">{description}</p>
                  <span className="text-primary mt-auto pt-5 text-xs font-semibold uppercase">
                    {detail}
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="marketplace" className="bg-[#dce9ff] px-4 py-16 md:px-6 md:py-20">
          <div className="mx-auto max-w-[1440px]">
            <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="max-w-3xl">
                <p className="text-primary text-xs font-semibold uppercase tracking-[0.12em]">
                  Écosystème certifié
                </p>
                <h2 className="mt-2 text-3xl font-bold text-[#002546] md:text-4xl">
                  Étendez vos capacités avec les logiciels certifiés GUC
                </h2>
                <p className="text-muted-foreground mt-4 leading-7">
                  Connectez vos outils de gestion au Guichet Unique pour automatiser vos opérations
                  comptables et fiscales.
                </p>
              </div>
              <Link
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md bg-[#002546] px-4 py-2 text-sm font-semibold text-white hover:bg-[#123b63]"
                href="/marketplace"
              >
                Voir la marketplace <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {PRODUCTS.map(({ icon: Icon, badge, name, category, description, price }) => (
                <article
                  className="flex min-h-72 flex-col overflow-hidden rounded-lg bg-white"
                  key={name}
                >
                  <div className="flex flex-1 flex-col p-5 md:p-6">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <span className="flex size-12 items-center justify-center rounded-lg bg-[#dce9ff] text-[#002546]">
                        <Icon className="size-6" aria-hidden="true" />
                      </span>
                      <span className="rounded bg-[#d3e4fe] px-2 py-1 text-[10px] font-semibold text-[#004a7a]">
                        {badge}
                      </span>
                    </div>
                    <h3 className="font-semibold text-[#002546]">{name}</h3>
                    <p className="text-muted-foreground mt-1 text-xs">{category}</p>
                    <p className="text-muted-foreground mt-3 text-sm leading-6">{description}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-[#f1f5f9] p-4">
                    <p className="text-foreground text-xs">
                      À partir de
                      <br />
                      <strong className="text-sm">{price}</strong>
                      <span className="text-muted-foreground"> /mois</span>
                    </p>
                    <Link
                      className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-3 py-2 text-xs font-semibold"
                      href="/marketplace"
                    >
                      Découvrir
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-white px-4 py-16 md:px-6 md:py-20">
          <div className="mx-auto max-w-[1440px]">
            <div className="mb-14 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {METRICS.map(({ value, label, accent }) => (
                <div
                  className="rounded-lg bg-[#eff4ff] px-3 py-5 text-center md:px-5 md:py-6"
                  key={label}
                >
                  <p
                    className={`${accent ? 'text-primary' : 'text-[#002546]'} text-2xl font-bold tabular-nums md:text-3xl`}
                  >
                    {value}
                  </p>
                  <p className="text-muted-foreground mt-2 text-xs leading-5 md:text-sm">{label}</p>
                </div>
              ))}
            </div>
            <SectionHeading
              eyebrow="Retours d’expérience"
              title="Adopté par les entreprises du Cameroun"
            />
            <div className="grid gap-4 md:grid-cols-3">
              {TESTIMONIALS.map(({ quote, initials, name, role }) => (
                <figure
                  className="flex min-h-56 flex-col justify-between rounded-lg bg-[#eff4ff] p-5 md:p-6"
                  key={name}
                >
                  <div>
                    <div className="text-primary mb-3 flex gap-1" aria-label="5 étoiles sur 5">
                      {Array.from({ length: 5 }, (_, index) => (
                        <Star className="size-4 fill-current" key={index} aria-hidden="true" />
                      ))}
                    </div>
                    <blockquote className="text-foreground text-sm leading-6">“{quote}”</blockquote>
                  </div>
                  <figcaption className="mt-6 flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#002546] text-xs font-bold text-white">
                      {initials}
                    </span>
                    <span>
                      <strong className="text-foreground block text-sm">{name}</strong>
                      <span className="text-muted-foreground text-xs">{role}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="bg-[#eff4ff] px-4 py-16 md:px-6 md:py-20">
          <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-xl bg-[#002546] px-6 py-10 text-white shadow-[0_12px_32px_-12px_rgba(18,59,99,0.2)] md:px-14 md:py-14">
            <div className="relative max-w-4xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded bg-white/10 px-3 py-2 text-xs font-semibold text-[#a6c9f9]">
                <ShieldCheck className="size-4" aria-hidden="true" /> Portail national certifié DGI
                &amp; MINFI
              </div>
              <h2 className="text-3xl font-bold leading-tight md:text-4xl">
                Prêt à moderniser la gestion fiscale de votre entreprise ?
              </h2>
              <p className="mt-4 max-w-2xl leading-7 text-[#d3e4ff]">
                Rejoignez les entreprises qui sécurisent leurs opérations sur le portail officiel et
                simplifiez vos démarches.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-5 py-3 text-sm font-semibold"
                  href="/register"
                >
                  Créer un compte contribuable <UserRound className="size-4" aria-hidden="true" />
                </Link>
                <a
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-white/10 px-5 py-3 text-sm font-semibold hover:bg-white/15"
                  href="#features"
                >
                  Consulter les fonctionnalités <FileText className="size-4" aria-hidden="true" />
                </a>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/15 pt-5 text-xs text-[#d3e4ff]">
                <a className="inline-flex items-center gap-2 hover:text-white" href="tel:8200">
                  <Headphones className="size-4 text-[#76bbff]" aria-hidden="true" /> Assistance
                  dédiée : <strong className="text-white">8200 (gratuit)</strong>
                </a>
                <a
                  className="inline-flex items-center gap-2 hover:text-white"
                  href="tel:+237222201800"
                >
                  <Smartphone className="size-4 text-[#76bbff]" aria-hidden="true" /> Standard MINFI
                  : <strong className="text-white">+237 222 20 18 00</strong>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#eff4ff] px-4 pb-6 pt-12 md:px-6">
        <div className="mx-auto grid max-w-[1440px] gap-8 border-b border-[#c3c6cf] pb-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2 font-semibold text-[#002546]">
              <span className="flex size-9 items-center justify-center rounded-md bg-[#002546] text-white">
                <Landmark className="size-5" aria-hidden="true" />
              </span>
              GUC Cameroun
            </Link>
            <p className="text-muted-foreground mt-4 text-sm leading-6">
              Guichet Unique du Contribuable, plateforme nationale sous tutelle du MINFI et de la
              Direction Générale des Impôts du Cameroun.
            </p>
            <div className="mt-3 flex gap-2">
              <span className="rounded bg-[#dce9ff] px-2 py-1 text-[10px] font-semibold text-[#43474e]">
                CGI 2025
              </span>
              <span className="rounded bg-[#dce9ff] px-2 py-1 text-[10px] font-semibold text-[#43474e]">
                ANTIC SECURED
              </span>
            </div>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#002546]">Navigation</h3>
            <ul className="text-muted-foreground mt-3 space-y-2 text-sm">
              <li>
                <a className="hover:text-primary" href="#accueil">
                  Accueil
                </a>
              </li>
              <li>
                <Link className="hover:text-primary" href="/about">
                  À propos du GUC
                </Link>
              </li>
              <li>
                <Link className="hover:text-primary" href="/features">
                  Fonctionnalités
                </Link>
              </li>
              <li>
                <Link className="hover:text-primary" href="/marketplace">
                  Marketplace
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#002546]">
              Espace usagers
            </h3>
            <ul className="text-muted-foreground mt-3 space-y-2 text-sm">
              <li>
                <Link className="hover:text-primary" href="/register">
                  Créer un compte
                </Link>
              </li>
              <li>
                <Link className="hover:text-primary" href="/login">
                  Se connecter
                </Link>
              </li>
              <li>
                <a className="hover:text-primary" href="#features">
                  Déclarations en ligne
                </a>
              </li>
              <li>
                <a className="hover:text-primary" href="#features">
                  Télépaiement SYGMA / Mobile Money
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#002546]">Assistance</h3>
            <ul className="text-muted-foreground mt-3 space-y-2 text-sm">
              <li>
                <Link className="hover:text-primary" href="/support">
                  Centre d’aide
                </Link>
              </li>
              <li>
                <Link className="hover:text-primary" href="/support">
                  FAQ &amp; guides
                </Link>
              </li>
              <li>
                <a className="hover:text-primary" href="tel:8200">
                  Contactez un conseiller
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#002546]">
              Cadre légal
            </h3>
            <ul className="text-muted-foreground mt-3 space-y-2 text-sm">
              <li>
                <Link className="hover:text-primary" href="/support">
                  Code Général des Impôts
                </Link>
              </li>
              <li>
                <Link className="hover:text-primary" href="/support">
                  Sécurité ANTIC
                </Link>
              </li>
              <li>
                <Link className="hover:text-primary" href="/support">
                  Protection des données
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-5 flex max-w-[1440px] flex-col items-start justify-between gap-3 rounded-lg bg-white px-4 py-4 text-xs sm:flex-row sm:items-center">
          <span className="inline-flex items-center gap-2 font-semibold text-[#002546]">
            <span className="size-2 rounded-full bg-[#002546]" /> République du Cameroun · CEMAC
          </span>
          <span className="text-muted-foreground">
            © {new Date().getFullYear()} Ministère des Finances — Direction Générale des Impôts.
          </span>
          <a className="font-semibold text-[#002546]" href="tel:+237222201800">
            Ligne verte : +237 222 20 18 00 / 8200
          </a>
        </div>
      </footer>
    </div>
  );
}
