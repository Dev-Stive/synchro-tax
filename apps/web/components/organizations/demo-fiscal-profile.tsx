import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Check,
  ChevronRight,
  CircleHelp,
  FileBadge2,
  FileCheck2,
  MapPin,
  Pencil,
  ShieldAlert,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { orgPaths } from '@/lib/constants/routes';

const sections = [
  { id: 'identite', label: 'Identité légale', icon: Building2 },
  { id: 'adresse', label: 'Adresse et activité', icon: MapPin },
  { id: 'fiscalite', label: 'Rattachement fiscal', icon: FileBadge2 },
  { id: 'verification', label: 'Vérification', icon: ShieldAlert },
];

export function DemoFiscalProfile({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground mb-5 flex items-center gap-2 text-sm">
        <Link
          href={paths.dashboard}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Tableau de bord
        </Link>
        <ChevronRight className="size-4" />
        <span>Profil fiscal</span>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">PARAMÈTRES DE L’ORGANISATION</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Profil fiscal et organisation
          </h1>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm">
            Consultez les informations légales et fiscales utilisées pour vos factures et
            déclarations.
          </p>
        </div>
        <span className="border-border bg-card text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium">
          <span className="size-2 rounded-full bg-amber-500" /> Vérification à compléter
        </span>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav
          aria-label="Sections du profil"
          className="border-border bg-card h-fit rounded-xl border p-2 lg:sticky lg:top-6"
        >
          {sections.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className="text-muted-foreground hover:bg-accent hover:text-foreground flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors"
            >
              <Icon className="size-4" />
              {label}
            </a>
          ))}
          <div className="border-border my-2 border-t" />
          <Link
            href={paths.dashboard}
            className="text-muted-foreground hover:bg-accent hover:text-foreground flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors"
          >
            <ArrowLeft className="size-4" />
            Retour au tableau
          </Link>
        </nav>

        <div className="min-w-0 space-y-5">
          <section
            id="identite"
            className="border-border bg-card text-card-foreground scroll-mt-6 rounded-xl border shadow-sm"
          >
            <SectionHeading
              icon={Building2}
              title="Identité légale"
              description="Nom officiel et identifiants enregistrés pour votre organisation."
              action="Modifier le profil"
            />
            <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2 lg:p-6">
              <Field label="Dénomination légale" value="Mboa Conseil & Services SARL" />
              <Field label="Nom commercial" value="Mboa Conseil" />
              <Field label="Forme" value="Personne morale · SARL" />
              <Field label="Secteur d’activité" value="Conseil et services aux entreprises" />
              <Field label="NIU" value="M092012345678A" badge="Vérifié" />
              <Field label="RCCM" value="RC/DLA/2021/B/1842" badge="En attente" />
            </div>
            <div className="border-border bg-muted/40 text-muted-foreground flex items-start gap-2 border-t px-5 py-3 text-xs lg:px-6">
              <CircleHelp className="mt-0.5 size-3.5 shrink-0" />
              Les identifiants affichés sont des exemples fictifs. Leur validation dépend du
              résultat de vérification enregistré.
            </div>
          </section>

          <section
            id="adresse"
            className="border-border bg-card text-card-foreground scroll-mt-6 rounded-xl border shadow-sm"
          >
            <SectionHeading
              icon={MapPin}
              title="Adresse et activité"
              description="Coordonnées déclarées pour le profil de l’organisation."
              action="Modifier l’adresse"
            />
            <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2 lg:p-6">
              <Field label="Pays" value="Cameroun" trailing="CM" />
              <Field label="Région" value="Littoral" />
              <Field label="Ville" value="Douala" />
              <Field label="Adresse" value="Rue Joss, Akwa · Douala" />
              <Field
                label="Devise de référence"
                value="Franc CFA d’Afrique centrale"
                trailing="XAF"
              />
              <Field label="Exercice fiscal" value="Du 1er janvier au 31 décembre" />
            </div>
          </section>

          <section
            id="fiscalite"
            className="border-border bg-card text-card-foreground scroll-mt-6 rounded-xl border shadow-sm"
          >
            <SectionHeading
              icon={FileBadge2}
              title="Rattachement fiscal"
              description="Administration et centre fiscal associés à votre organisation."
              action="Modifier le rattachement"
            />
            <div className="grid gap-4 p-5 sm:grid-cols-2 lg:p-6">
              <div className="border-border rounded-lg border p-4">
                <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                  Administration fiscale
                </p>
                <p className="mt-2 font-medium">Direction Générale des Impôts</p>
                <p className="text-muted-foreground mt-1 text-sm">
                  Cameroun · Administration fiscale
                </p>
              </div>
              <div className="border-border rounded-lg border p-4">
                <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
                  Centre de rattachement
                </p>
                <p className="mt-2 font-medium">Centre des Impôts de Douala-Akwa</p>
                <p className="text-muted-foreground mt-1 text-sm">Douala, Littoral</p>
              </div>
            </div>
          </section>

          <section
            id="verification"
            className="border-border bg-card text-card-foreground scroll-mt-6 rounded-xl border shadow-sm"
          >
            <SectionHeading
              icon={BadgeCheck}
              title="État de vérification"
              description="Suivi des contrôles d’identité, d’identifiant fiscal et d’activité."
            />
            <div className="p-5 lg:p-6">
              <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-500/25 bg-amber-500/5 p-4">
                <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-sm font-medium">
                    Votre profil nécessite encore une vérification
                  </p>
                  <p className="text-muted-foreground mt-1 text-sm">
                    Le NIU est validé. Le registre de commerce et les informations d’activité
                    restent à confirmer.
                  </p>
                </div>
              </div>
              <div className="divide-border divide-y">
                <VerificationRow
                  title="Identifiant fiscal (NIU)"
                  status="Vérifié"
                  detail="Contrôle manuel · 12 nov. 2026"
                  verified
                />
                <VerificationRow
                  title="Identité de l’organisation"
                  status="En attente"
                  detail="Documents complémentaires nécessaires"
                />
                <VerificationRow
                  title="Activité déclarée"
                  status="À vérifier"
                  detail="Aucun contrôle enregistré"
                />
              </div>
              <p className="text-muted-foreground mt-4 text-xs">
                Ce statut représente le suivi interne du dossier ; il ne constitue pas une
                certification officielle.
              </p>
            </div>
          </section>
          <p className="text-muted-foreground text-center text-xs">
            Aperçu de démonstration · informations fictives
          </p>
        </div>
      </div>
    </main>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: string;
}) {
  return (
    <div className="border-border flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4 lg:px-6">
      <div className="flex items-start gap-3">
        <span className="bg-primary/8 text-primary inline-flex size-9 shrink-0 items-center justify-center rounded-lg">
          <Icon className="size-4" />
        </span>
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-muted-foreground mt-1 text-sm">{description}</p>
        </div>
      </div>
      {action && (
        <button
          type="button"
          className="border-border bg-background hover:bg-accent inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium"
        >
          <Pencil className="size-3.5" />
          {action}
        </button>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  badge,
  trailing,
}: {
  label: string;
  value: string;
  badge?: string;
  trailing?: string;
}) {
  return (
    <div>
      <p className="text-muted-foreground text-xs font-medium">{label}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{value}</span>
        {trailing && (
          <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[11px] font-semibold">
            {trailing}
          </span>
        )}
        {badge && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badge === 'Vérifié' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}
          >
            {badge === 'Vérifié' && <Check className="size-3" />}
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}

function VerificationRow({
  title,
  status,
  detail,
  verified = false,
}: {
  title: string;
  status: string;
  detail: string;
  verified?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-3.5">
      <span
        className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${verified ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}
      >
        {verified ? <Check className="size-4" /> : <FileCheck2 className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-muted-foreground mt-0.5 text-xs">{detail}</p>
      </div>
      <span
        className={`rounded-full px-2.5 py-1 text-xs font-medium ${verified ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}
      >
        {status}
      </span>
    </div>
  );
}
