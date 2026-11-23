import {
  ArrowLeft,
  BadgeCheck,
  Clock3,
  Mail,
  Shield,
  ShieldCheck,
  Users,
  UserRoundX,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  demoInvitations,
  demoOrganizationRoles,
  demoTeamMembers,
  type DemoInvitation,
  type DemoTeamMember,
} from '@/features/organizations/demo-team-data';
import { orgPaths } from '@/lib/constants/routes';

export function DemoTeamAccessPage({ organizationId }: { organizationId: string }) {
  const paths = orgPaths(organizationId);
  const activeCount = demoTeamMembers.filter(
    (member) => member.membershipStatus === 'active',
  ).length;
  const pendingCount = demoInvitations.filter(
    (invitation) => invitation.status === 'pending',
  ).length;
  const suspendedCount = demoTeamMembers.filter(
    (member) => member.membershipStatus === 'suspended',
  ).length;

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={paths.dashboard}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="size-4" /> Tableau de bord
        </Link>
        <span>/</span>
        <span>Equipe et acces</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">ESPACE ORGANISATION</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Equipe et acces
          </h1>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm">
            Gerez les membres, leurs roles et les invitations de votre organisation.
          </p>
        </div>
        <span className="border-border bg-card text-muted-foreground inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
          <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" /> Donnees de
          demonstration
        </span>
      </header>

      <nav aria-label="Sections de l equipe" className="flex flex-wrap gap-2">
        <a
          href="#members"
          className="border-border bg-card hover:bg-accent rounded-lg border px-3 py-2 text-sm font-medium"
        >
          Membres
        </a>
        <a
          href="#invitations"
          className="border-border bg-card hover:bg-accent rounded-lg border px-3 py-2 text-sm font-medium"
        >
          Invitations
        </a>
        <a
          href="#roles"
          className="border-border bg-card hover:bg-accent rounded-lg border px-3 py-2 text-sm font-medium"
        >
          Roles
        </a>
      </nav>

      <section aria-label="Resume de l equipe" className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={Users}
          label="Membres actifs"
          value={String(activeCount)}
          detail="Acces actif a l organisation"
          tone="blue"
        />
        <Stat
          icon={Mail}
          label="Invitations en attente"
          value={String(pendingCount)}
          detail="Avant leur date d expiration"
          tone="amber"
        />
        <Stat
          icon={UserRoundX}
          label="Acces suspendus"
          value={String(suspendedCount)}
          detail="Membres conserves dans l historique"
          tone="neutral"
        />
      </section>

      <section
        id="members"
        className="border-border bg-card text-card-foreground scroll-mt-6 overflow-hidden rounded-xl border shadow-sm"
      >
        <div className="border-border flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Users className="text-primary size-4" />
              <h2 className="font-semibold">Membres de l organisation</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Statut d appartenance, role attribue et perimetre d acces.
            </p>
          </div>
          <span className="text-muted-foreground text-sm">{demoTeamMembers.length} membres</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Membre</th>
                <th className="px-4 py-3 font-medium">Role organisation</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3 font-medium">Periode d acces</th>
                <th className="px-5 py-3 text-right font-medium">Depuis</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {demoTeamMembers.map((member) => (
                <MemberRow key={member.id} member={member} />
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-border text-muted-foreground flex items-center gap-2 border-t px-5 py-3 text-xs">
          <Shield className="size-4 shrink-0" /> Une organisation conserve toujours un proprietaire
          actif.
        </div>
      </section>

      <section
        id="invitations"
        className="border-border bg-card text-card-foreground scroll-mt-6 overflow-hidden rounded-xl border shadow-sm"
      >
        <div className="border-border flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Mail className="text-primary size-4" />
              <h2 className="font-semibold">Invitations</h2>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              Suivi de l adresse invitee, du role et de la date d expiration.
            </p>
          </div>
          <span className="text-muted-foreground text-sm">
            {demoInvitations.length} invitations
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Adresse invitee</th>
                <th className="px-4 py-3 font-medium">Role propose</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3 font-medium">Expiration</th>
                <th className="px-5 py-3 text-right font-medium">Envoyee par</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {demoInvitations.map((invitation) => (
                <InvitationRow key={invitation.id} invitation={invitation} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-border text-muted-foreground border-t px-5 py-3 text-xs">
          Les invitations de demonstration ne contiennent aucun jeton. En production, seul son hash
          est conserve.
        </p>
      </section>

      <section id="roles" className="scroll-mt-6 space-y-3">
        <div>
          <div className="flex items-center gap-2">
            <BadgeCheck className="text-primary size-4" />
            <h2 className="font-semibold">Roles d organisation</h2>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Les roles determinent les autorisations; les attributions peuvent aussi etre limitees
            dans le temps ou a une periode.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {demoOrganizationRoles.map((role) => (
            <RoleCard key={role.code} role={role} />
          ))}
        </div>
      </section>
      <p className="text-muted-foreground text-center text-xs">
        Vue locale de demonstration · aucune invitation ni modification d acces n est envoyee.
      </p>
    </main>
  );
}

function MemberRow({ member }: { member: DemoTeamMember }) {
  const active = member.membershipStatus === 'active';
  const status = active
    ? 'Actif'
    : member.membershipStatus === 'suspended'
      ? 'Suspendu'
      : 'Revoque';
  return (
    <tr className="hover:bg-muted/25">
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="bg-primary/10 text-primary inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
            {member.initials}
          </span>
          <span>
            <span className="block font-medium">{member.name}</span>
            <span className="text-muted-foreground mt-0.5 block text-xs">{member.email}</span>
          </span>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className="font-medium">{member.roleLabel}</span>
        <span className="text-muted-foreground mt-0.5 block font-mono text-xs">
          {member.roleCode}
        </span>
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${active ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}
        >
          <span className={`size-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          {status}
        </span>
      </td>
      <td className="text-muted-foreground px-4 py-3">
        {member.periodFrom && member.periodTo
          ? `${formatDate(member.periodFrom)} - ${formatDate(member.periodTo)}`
          : 'Sans limite de periode'}
        {member.validUntil && (
          <span className="mt-0.5 block text-xs">
            Valide jusqu au {formatDate(member.validUntil)}
          </span>
        )}
      </td>
      <td className="text-muted-foreground px-5 py-3 text-right">{formatDate(member.joinedAt)}</td>
    </tr>
  );
}

function InvitationRow({ invitation }: { invitation: DemoInvitation }) {
  const statusMap = {
    pending: { label: 'En attente', tone: 'amber' },
    accepted: { label: 'Acceptee', tone: 'green' },
    expired: { label: 'Expiree', tone: 'neutral' },
    revoked: { label: 'Revoquee', tone: 'neutral' },
  } as const;
  const state = statusMap[invitation.status];
  return (
    <tr className="hover:bg-muted/25">
      <td className="px-5 py-3">
        <span className="font-medium">{invitation.email}</span>
        <span className="text-muted-foreground mt-0.5 block text-xs">
          Creee le {formatDate(invitation.createdAt)}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className="font-medium">{invitation.roleLabel}</span>
        {invitation.periodFrom && invitation.periodTo && (
          <span className="text-muted-foreground mt-0.5 block text-xs">
            Periode : {formatDate(invitation.periodFrom)} - {formatDate(invitation.periodTo)}
          </span>
        )}
      </td>
      <td className="px-4 py-3">
        <Pill label={state.label} tone={state.tone} />
      </td>
      <td className="text-muted-foreground px-4 py-3">{formatDate(invitation.expiresAt)}</td>
      <td className="text-muted-foreground px-5 py-3 text-right">{invitation.invitedBy}</td>
    </tr>
  );
}

function RoleCard({ role }: { role: (typeof demoOrganizationRoles)[number] }) {
  const tones = {
    violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    neutral: 'bg-muted text-muted-foreground',
  };
  const count =
    demoTeamMembers.filter((member) => member.roleCode === role.code).length +
    demoInvitations.filter(
      (invitation) => invitation.roleCode === role.code && invitation.status === 'pending',
    ).length;
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{role.label}</h3>
          <p className="text-muted-foreground mt-1 font-mono text-xs">{role.code}</p>
        </div>
        <span
          className={`inline-flex size-9 items-center justify-center rounded-lg ${tones[role.tone]}`}
        >
          <ShieldCheck className="size-4" />
        </span>
      </div>
      <p className="text-muted-foreground mt-4 text-sm">{role.access}</p>
      <div className="border-border text-muted-foreground mt-4 flex items-center justify-between border-t pt-3 text-xs">
        <span>
          {count} membre{count > 1 ? 's' : ''} ou invitation{count > 1 ? 's' : ''}
        </span>
        <span>Role organisation</span>
      </div>
    </article>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  tone: 'blue' | 'amber' | 'neutral';
}) {
  const tones = {
    blue: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    neutral: 'bg-muted text-muted-foreground',
  };
  return (
    <article className="border-border bg-card text-card-foreground rounded-xl border p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span
          className={`inline-flex size-9 items-center justify-center rounded-lg ${tones[tone]}`}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-2 text-xs">{detail}</p>
    </article>
  );
}

function Pill({ label, tone }: { label: string; tone: 'amber' | 'green' | 'neutral' }) {
  const tones = {
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    neutral: 'bg-muted text-muted-foreground',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}
    >
      <Clock3 className="size-3.5" />
      {label}
    </span>
  );
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00`));
}
