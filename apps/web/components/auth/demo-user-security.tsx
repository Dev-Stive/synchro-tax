import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  Clock3,
  Fingerprint,
  KeyRound,
  Laptop,
  Mail,
  MonitorSmartphone,
  Phone,
  Shield,
  ShieldCheck,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  demoMfaFactors,
  demoRecoveryCodesRemaining,
  demoUserSessions,
} from '@/features/auth/demo-user-security-data';
import type { User } from '@/lib/auth/session';
import { mePaths } from '@/lib/constants/routes';

const localeLabels: Record<string, string> = {
  fr: 'Francais',
  en: 'English',
  es: 'Espanol',
  pt: 'Portugues',
  ar: 'Arabic',
  sg: 'Sango',
};

export function DemoUserProfilePage({ user }: { user: User }) {
  const activeSessions = demoUserSessions.filter(
    (session) => session.current || new Date(session.expiresAt) > new Date(),
  ).length;
  const verifiedContacts =
    Number(Boolean(user.emailVerifiedAt)) + Number(Boolean(user.phoneVerifiedAt));
  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link href="/me" className="hover:text-foreground inline-flex items-center gap-1">
          <ArrowLeft className="size-4" /> Espace personnel
        </Link>
        <span>/</span>
        <span>Profil utilisateur</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">COMPTE PERSONNEL</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Profil et securite
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Coordonnees, langue, sessions ouvertes et authentification renforcee.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="size-4" /> Compte actif
        </span>
      </header>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)]">
        <article className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
          <div className="border-border flex items-center gap-4 border-b p-5">
            <div className="bg-primary/10 text-primary flex size-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold">
              {initials(user.fullName)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold">{user.fullName}</h2>
              <p className="text-muted-foreground mt-0.5 truncate text-sm">
                Compte utilisateur Synchro Tax
              </p>
            </div>
          </div>
          <div className="divide-border divide-y">
            <ContactRow
              icon={Mail}
              label="Adresse e-mail"
              value={user.email ?? 'Non renseignee'}
              verified={Boolean(user.emailVerifiedAt)}
            />
            <ContactRow
              icon={Phone}
              label="Telephone"
              value={user.phoneE164 ?? 'Non renseigne'}
              verified={Boolean(user.phoneVerifiedAt)}
            />
            <div className="flex items-center gap-3 px-5 py-4">
              <span className="bg-muted text-muted-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-lg">
                <BadgeCheck className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-muted-foreground text-xs">Langue de l interface</p>
                <p className="mt-0.5 text-sm font-medium">
                  {localeLabels[user.locale] ?? user.locale}
                </p>
              </div>
              <span className="text-muted-foreground text-xs">
                Modifiable depuis le menu utilisateur
              </span>
            </div>
          </div>
          <p className="border-border text-muted-foreground border-t px-5 py-3 text-xs">
            Les donnees de securite sensibles, secrets et empreintes ne sont jamais affichees.
          </p>
        </article>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <OverviewCard
            icon={MonitorSmartphone}
            title="Sessions actives"
            value={`${activeSessions} sessions`}
            detail="Appareils connectes a votre compte"
            href={mePaths.sessions}
            action="Gerer les sessions"
            tone="blue"
          />
          <OverviewCard
            icon={KeyRound}
            title="Facteurs d authentification"
            value={`${demoMfaFactors.length} facteurs actifs`}
            detail={`${demoRecoveryCodesRemaining} codes de secours non utilises`}
            href={mePaths.mfaFactors}
            action="Voir les facteurs"
            tone="violet"
          />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <InfoCard label="Nom complet" value={user.fullName} />
        <InfoCard label="Compte cree le" value={formatDate(user.createdAt)} />
        <InfoCard
          label="Derniere connexion"
          value={user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Aucune connexion recente'}
        />
      </section>
      <div className="border-border bg-muted/20 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-4">
        <div>
          <p className="text-sm font-medium">Coordonnees verifiees</p>
          <p className="text-muted-foreground mt-1 text-xs">
            {verifiedContacts} sur 2 canaux de contact confirmes. Un canal confirme est requis pour
            un compte actif.
          </p>
        </div>
        <Link
          href={mePaths.mfaFactors}
          className="text-primary inline-flex items-center gap-2 text-sm font-medium hover:underline"
        >
          Parametres de securite <ArrowRight className="size-4" />
        </Link>
      </div>
      <p className="text-muted-foreground text-center text-xs">
        Profil de demonstration · aucune modification n est enregistree sur cette page.
      </p>
    </main>
  );
}

export function DemoSessionsPage() {
  const active = demoUserSessions.filter(
    (session) => session.current || new Date(session.expiresAt) > new Date(),
  );
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={mePaths.profile}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Profil
        </Link>
        <span>/</span>
        <span>Sessions</span>
      </div>
      <header>
        <p className="text-primary text-sm font-medium">SECURITE DU COMPTE</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Sessions et appareils
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Verifiez les appareils recemment connectes a votre compte.
        </p>
      </header>
      <div className="border-border bg-card text-muted-foreground rounded-xl border p-4 text-sm shadow-sm">
        <span className="text-foreground font-semibold">{active.length} sessions actives</span> ·
        les adresses IP ne sont pas affichees dans cette vue de demonstration.
      </div>
      <section className="space-y-3">
        {demoUserSessions.map((session) => {
          const isActive = session.current || new Date(session.expiresAt) > new Date();
          const Icon = session.client.includes('iPhone') ? Smartphone : Laptop;
          return (
            <article
              key={session.id}
              className="border-border bg-card text-card-foreground flex flex-wrap items-center gap-4 rounded-xl border p-5 shadow-sm"
            >
              <span className="bg-primary/10 text-primary inline-flex size-11 shrink-0 items-center justify-center rounded-xl">
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{session.client}</h2>
                  {session.current && (
                    <span className="rounded-full bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-400">
                      Session actuelle
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground mt-1 text-sm">{session.detail}</p>
                <p className="text-muted-foreground mt-2 text-xs">
                  Derniere activite : {formatDateTime(session.lastSeenAt)} · Creee le{' '}
                  {formatDate(session.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm">
                {isActive ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                    <span className="size-2 rounded-full bg-emerald-500" />
                    Active
                  </span>
                ) : (
                  <span className="text-muted-foreground inline-flex items-center gap-1.5">
                    <Clock3 className="size-4" />
                    Expiree
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </section>
      <p className="border-border bg-muted/20 text-muted-foreground rounded-xl border px-5 py-4 text-xs leading-relaxed">
        La revocation d une session est desactivee en mode demonstration. Les identifiants de
        session et jetons ne sont pas exposes.
      </p>
    </main>
  );
}

export function DemoMfaFactorsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={mePaths.profile}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Profil
        </Link>
        <span>/</span>
        <span>Authentification renforcee</span>
      </div>
      <header>
        <p className="text-primary text-sm font-medium">SECURITE DU COMPTE</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Facteurs d authentification
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Facteurs confirmes associes a votre compte.
        </p>
      </header>
      <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
        <span className="inline-flex size-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <p className="font-semibold">Authentification renforcee active</p>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {demoMfaFactors.length} facteurs de confiance sont configures.
          </p>
        </div>
      </div>
      <section className="space-y-3">
        {demoMfaFactors.map((factor) => {
          const Icon = factor.kind === 'webauthn' ? Fingerprint : Smartphone;
          return (
            <article
              key={factor.id}
              className="border-border bg-card text-card-foreground flex flex-wrap items-center gap-4 rounded-xl border p-5 shadow-sm"
            >
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-400">
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{factor.label}</h2>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Confirme
                  </span>
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                  {factor.kind === 'totp'
                    ? 'Code temporaire a 6 chiffres (TOTP)'
                    : 'Cle de securite WebAuthn / biometrie'}
                </p>
                <p className="text-muted-foreground mt-2 text-xs">
                  Ajoute le {formatDate(factor.confirmedAt)} · Derniere utilisation :{' '}
                  {formatDateTime(factor.lastUsedAt)}
                </p>
              </div>
            </article>
          );
        })}
      </section>
      <section className="border-border bg-card text-card-foreground flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400">
            <Shield className="size-5" />
          </span>
          <div>
            <h2 className="font-semibold">Codes de secours</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {demoRecoveryCodesRemaining} codes restent disponibles. Leur contenu n est jamais relu
              ni affiche.
            </p>
          </div>
        </div>
        <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          Disponibles
        </span>
      </section>
      <p className="border-border bg-muted/20 text-muted-foreground rounded-xl border px-5 py-4 text-xs leading-relaxed">
        Cette liste est une maquette. L ajout, la suppression et la regeneration de facteurs
        necessitent une confirmation cote serveur et restent inactifs en mode demonstration.
      </p>
    </main>
  );
}

function ContactRow({
  icon: Icon,
  label,
  value,
  verified,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  verified: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-5 py-4">
      <span className="bg-muted text-muted-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-lg">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="mt-0.5 break-all text-sm font-medium">{value}</p>
      </div>
      <span
        className={`inline-flex items-center gap-1 text-xs font-medium ${verified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}
      >
        {verified ? <Check className="size-3.5" /> : <Clock3 className="size-3.5" />}
        {verified ? 'Verifie' : 'A verifier'}
      </span>
    </div>
  );
}

function OverviewCard({
  icon: Icon,
  title,
  value,
  detail,
  href,
  action,
  tone,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  detail: string;
  href: string;
  action: string;
  tone: 'blue' | 'violet';
}) {
  const tones = {
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  };
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{title}</p>
        <span
          className={`inline-flex size-9 items-center justify-center rounded-lg ${tones[tone]}`}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-4 text-xl font-semibold">{value}</p>
      <p className="text-muted-foreground mt-1 text-xs">{detail}</p>
      <Link
        href={href}
        className="text-primary mt-4 inline-flex items-center gap-1 text-sm font-medium hover:underline"
      >
        {action}
        <ArrowRight className="size-4" />
      </Link>
    </article>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-4 shadow-sm">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-2 text-sm font-medium">{value}</p>
    </article>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}
