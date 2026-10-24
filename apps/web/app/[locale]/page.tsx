/**
 * Rôle : Landing publique. Si session → redirect vers le dashboard de
 * la première organisation. Sinon → landing marketing.
 *
 * Dépend de :
 *   - `next/image` (photos Unsplash)
 *   - `@hugeicons/react` (icônes features)
 *   - `@/lib/auth/session` (getSession — redirect si authentifié)
 *   - `@/i18n/navigation` (Link localisé)
 *
 * À respecter :
 *   - Server Component — toutes les animations sont CSS-only
 *     (`tw-animate-css` déjà importé par `@workspace/ui/globals.css`).
 *   - Si `getSession()` throw → on affiche la landing (pas de crash).
 *   - Si session + org → redirect vers `/o/{id}/dashboard`.
 *   - `<Image priority>` sur le hero pour un LCP rapide.
 *   - `remotePatterns` Unsplash configuré dans `next.config.ts`.
 */

import Image from 'next/image';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AccountSetting01FreeIcons,
  Analytics01Icon,
  CheckmarkBadge01Icon,
  CloudServerIcon,
  FileValidationIcon,
  Home01Icon,
  SecurityCheckIcon,
  Shield01Icon,
  SparklesIcon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons';

import { Link, redirect } from '@/i18n/navigation';
import { getSession } from '@/lib/auth/session';
import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';

const UNSPLASH = (id: string, w: number) =>
  `https://images.unsplash.com/${id}?w=${w}&q=80&auto=format&fit=crop`;

// ─── Data (inline pour un placeholder propre) ────────────────────────────
const FEATURES = [
  {
    icon: AccountSetting01FreeIcons,
    title: 'Comptabilité de trésorerie',
    body: 'Recettes, dépenses, pièces justificatives. Écritures immuables après validation, corrections tracées.',
  },
  {
    icon: FileValidationIcon,
    title: 'Déclarations fiscales',
    body: 'Préparez, faites approuver et transmettez vos déclarations avec preuve de soumission.',
  },
  {
    icon: Analytics01Icon,
    title: 'Tableau de bord temps réel',
    body: "Recettes, dépenses, trésorerie, échéances fiscales — visualisez tout en un coup d'œil.",
  },
  {
    icon: SecurityCheckIcon,
    title: 'Conformité OHADA',
    body: 'Plan comptable, journaux, balances — alignés sur les référentiels CEMAC et OHADA.',
  },
  {
    icon: CloudServerIcon,
    title: 'Documents centralisés',
    body: 'Scannez, horodatez, rattachez vos pièces. Stockage privé, URL signées de courte durée.',
  },
  {
    icon: UserGroupIcon,
    title: 'Collaboration sécurisée',
    body: 'Invitez votre comptable, votre équipe. Rôles et permissions granulaires par organisation.',
  },
] as const;

const STEPS = [
  {
    n: '01',
    title: 'Créez votre compte',
    body: 'Inscription en 2 minutes avec vérification email ou téléphone.',
  },
  {
    n: '02',
    title: 'Ajoutez votre organisation',
    body: 'Renseignez votre NIU, choisissez votre régime fiscal. Vérification automatique.',
  },
  {
    n: '03',
    title: 'Pilotez votre conformité',
    body: 'Enregistrez vos opérations, suivez vos obligations, anticipez les échéances.',
  },
] as const;

const STATS = [
  { value: '109', label: 'Tables métier' },
  { value: '22', label: 'Migrations SQL' },
  { value: '5', label: 'Langues supportées' },
  { value: '99.9%', label: 'Uptime cible' },
] as const;

const TESTIMONIALS = [
  {
    quote:
      "GUC m'a fait gagner un temps considérable sur mes déclarations. Les rappels automatiques évitent les pénalités de retard.",
    name: 'Aïssatou M.',
    role: 'Dirigeante, PME Douala',
    avatar: UNSPLASH('photo-1494790108377-be9c29b29330', 200),
  },
  {
    quote:
      "La traçabilité complète des écritures et l'audit chaîné par hash, c'est exactement ce qu'un comptable exigeant attend.",
    name: 'Jean-Paul T.',
    role: 'Expert-comptable, Yaoundé',
    avatar: UNSPLASH('photo-1507003211169-0a1dd7228f2d', 200),
  },
] as const;

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;

  // ✅ hasLocale narrow `locale` de `string` → `Locale`
  if (!hasLocale(routing.locales, locale)) {
    // Le layout `[locale]/layout.tsx` appelle déjà notFound(),
    // mais on sécurise le type ici.
    return null;
  }

  // Redirect silencieux si l'utilisateur est déjà connecté
  try {
    const session = await getSession();
    const org = session?.organizations?.[0];
    if (org) {
      redirect({ href: `/o/${org.id}/dashboard`, locale });
    }
  } catch {
    // Pas de session / erreur réseau → continuer vers la landing
  }

  return (
    <div className="bg-background min-h-screen">
      {/* ══════════ HEADER ══════════ */}
      <header className="border-border bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center">
              <HugeiconsIcon icon={Home01Icon} className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className="text-sm font-semibold tracking-tight">GUC</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm md:flex">
            <a href="#features" className="text-muted-foreground hover:text-foreground">
              Fonctionnalités
            </a>
            <a href="#how" className="text-muted-foreground hover:text-foreground">
              Comment ça marche
            </a>
            <a href="#testimonials" className="text-muted-foreground hover:text-foreground">
              Témoignages
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="text-muted-foreground hover:text-foreground hidden px-3 py-1.5 text-sm font-medium sm:inline-flex"
            >
              Connexion
            </Link>
            <Link
              href="/register"
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex px-3 py-1.5 text-sm font-medium"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </header>

      {/* ══════════ HERO ══════════ */}
      <section className="relative isolate overflow-hidden">
        <Image
          src={UNSPLASH('photo-1554224155-6726b3ff858f', 2400)}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="bg-linear-to-br absolute inset-0 from-black/85 via-black/70 to-black/50" />

        <div className="relative mx-auto max-w-6xl px-4 py-24 sm:py-32">
          <div className="max-w-2xl">
            <div className="animate-in fade-in slide-in-from-bottom-4 mb-6 inline-flex items-center gap-2 border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur duration-500">
              <HugeiconsIcon icon={SparklesIcon} className="h-3.5 w-3.5" strokeWidth={2} />
              Nouveau — disponible au Cameroun
            </div>

            <h1 className="animate-in fade-in slide-in-from-bottom-4 text-4xl font-bold tracking-tight text-white delay-100 duration-700 sm:text-5xl lg:text-6xl">
              La conformité comptable et fiscale,{' '}
              <span className="text-primary-foreground/90">simplifiée.</span>
            </h1>

            <p className="animate-in fade-in slide-in-from-bottom-4 mt-6 text-base text-white/80 delay-200 duration-700 sm:text-lg">
              Gérez votre comptabilité, préparez vos déclarations fiscales, et suivez vos
              obligations CEMAC — dans une plateforme unique, sécurisée et conforme OHADA.
            </p>

            <div className="animate-in fade-in slide-in-from-bottom-4 mt-8 flex flex-col gap-3 delay-300 duration-700 sm:flex-row">
              <Link
                href="/register"
                className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium"
              >
                Commencer gratuitement
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 border border-white/30 bg-white/10 px-6 py-3 text-sm font-medium text-white backdrop-blur hover:bg-white/20"
              >
                J'ai déjà un compte
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════ FEATURES ══════════ */}
      <section id="features" className="border-border border-b py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-primary text-xs font-semibold uppercase tracking-wider">
              Fonctionnalités
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Tout ce dont vous avez besoin
            </h2>
            <p className="text-muted-foreground mt-4">
              De la saisie comptable à la transmission fiscale, chaque étape est couverte.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <div
                key={f.title}
                className="border-border hover:border-primary/40 group border p-6 transition-colors"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground flex h-10 w-10 items-center justify-center transition-colors">
                  <HugeiconsIcon icon={f.icon} className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════ HOW IT WORKS ══════════ */}
      <section id="how" className="bg-muted/30 border-border border-b py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-primary text-xs font-semibold uppercase tracking-wider">
              Comment ça marche
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Trois étapes, pas plus
            </h2>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="relative">
                <p className="text-primary/20 text-6xl font-bold tabular-nums">{s.n}</p>
                <h3 className="mt-2 text-base font-semibold">{s.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════ STATS ══════════ */}
      <section className="border-border border-b py-16">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 md:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="text-center">
              <p className="text-primary text-3xl font-bold tabular-nums sm:text-4xl">{s.value}</p>
              <p className="text-muted-foreground mt-1 text-xs font-medium uppercase tracking-wide">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ══════════ TESTIMONIALS ══════════ */}
      <section id="testimonials" className="border-border border-b py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-primary text-xs font-semibold uppercase tracking-wider">
              Témoignages
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Ils nous font confiance
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {TESTIMONIALS.map((t) => (
              <figure key={t.name} className="border-border border p-6">
                <blockquote className="text-sm leading-relaxed">
                  <p>&ldquo;{t.quote}&rdquo;</p>
                </blockquote>
                <figcaption className="border-border mt-4 flex items-center gap-3 border-t pt-4">
                  <Image
                    src={t.avatar}
                    alt={t.name}
                    width={40}
                    height={40}
                    className="h-10 w-10 object-cover"
                  />
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-muted-foreground text-xs">{t.role}</p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════ CTA ══════════ */}
      <section className="bg-primary text-primary-foreground py-20">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <HugeiconsIcon
            icon={CheckmarkBadge01Icon}
            className="mx-auto h-10 w-10"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Prêt à simplifier votre conformité ?
          </h2>
          <p className="text-primary-foreground/80 mt-4 text-base">
            Créez votre compte gratuitement. Aucune carte bancaire requise.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="bg-background text-foreground hover:bg-background/90 inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium"
            >
              Créer mon compte
            </Link>
            <Link
              href="/login"
              className="border-primary-foreground/30 text-primary-foreground inline-flex items-center justify-center gap-2 border px-6 py-3 text-sm font-medium hover:bg-white/10"
            >
              Se connecter
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════ FOOTER ══════════ */}
      <footer className="border-border border-t py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="bg-primary text-primary-foreground flex h-7 w-7 items-center justify-center">
              <HugeiconsIcon icon={Home01Icon} className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <span className="text-sm font-semibold">GUC</span>
            <span className="text-muted-foreground text-xs">© {new Date().getFullYear()}</span>
          </div>
          <nav className="text-muted-foreground flex items-center gap-4 text-xs">
            <a href="/legal/privacy" className="hover:text-foreground">
              Confidentialité
            </a>
            <a href="/legal/terms" className="hover:text-foreground">
              CGU
            </a>
            <a href="/support" className="hover:text-foreground">
              Support
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/*
// apps/web/app/[locale]/page.tsx
import { redirect } from '@/i18n/navigation';
import { getSession } from '@/lib/auth/session';

export default async function Page() {
  const session = await getSession();
  if (session) {
    const org = session.organizations[0];
    if (org) redirect(`/o/${org.id}/dashboard`);
  }
  return <LandingContent />;
}
  */
