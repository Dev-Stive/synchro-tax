import {
  ArrowRight,
  Bell,
  BellRing,
  Check,
  ChevronRight,
  CircleAlert,
  FileText,
  ReceiptText,
  Settings2,
  ShieldAlert,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/i18n/navigation';
import {
  demoNotificationEvents,
  demoNotificationPreferences,
  demoNotifications,
  type DemoNotification,
  type NotificationChannel,
} from '@/features/notifications/demo-data';
import { mePaths } from '@/lib/constants/routes';
import { orgPaths } from '@/lib/constants/routes';

const channelLabels: Record<NotificationChannel, string> = {
  in_app: 'Dans l application',
  email: 'E-mail',
  sms: 'SMS',
  push: 'Notification push',
};

export function DemoNotificationsPage({ filter }: { filter: string }) {
  const unreadCount = demoNotifications.filter(
    (notification) => notification.readAt === null,
  ).length;
  const visible =
    filter === 'unread'
      ? demoNotifications.filter((notification) => notification.readAt === null)
      : demoNotifications;
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">CENTRE DE NOTIFICATIONS</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Notifications</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Alertes fiscales et activite de votre organisation, avec acces direct aux dossiers
            concernes.
          </p>
        </div>
        <Link
          href={mePaths.notificationPreferences}
          className="border-border bg-card hover:bg-accent inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium"
        >
          <Settings2 className="size-4" /> Preferences de reception
        </Link>
      </header>
      <section className="border-border bg-card text-card-foreground flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="bg-primary/10 text-primary inline-flex size-10 items-center justify-center rounded-lg">
            <BellRing className="size-5" />
          </span>
          <div>
            <p className="font-semibold">{unreadCount} alertes non lues</p>
            <p className="text-muted-foreground mt-0.5 text-sm">
              Les notifications sont reservees a votre compte.
            </p>
          </div>
        </div>
        <span className="text-muted-foreground text-xs">Donnees de demonstration</span>
      </section>
      <nav aria-label="Filtrer les notifications" className="flex gap-2">
        <Link
          href={mePaths.notifications}
          className={`rounded-lg border px-3 py-2 text-sm font-medium ${filter !== 'unread' ? 'border-primary/30 bg-primary/5 text-primary' : 'border-border bg-card hover:bg-accent'}`}
        >
          Toutes
        </Link>
        <Link
          href={`${mePaths.notifications}?filter=unread`}
          className={`rounded-lg border px-3 py-2 text-sm font-medium ${filter === 'unread' ? 'border-primary/30 bg-primary/5 text-primary' : 'border-border bg-card hover:bg-accent'}`}
        >
          Non lues <span className="ml-1 tabular-nums">{unreadCount}</span>
        </Link>
      </nav>
      <section aria-label="Liste des notifications" className="space-y-3">
        {visible.map((notification) => (
          <NotificationCard key={notification.id} notification={notification} />
        ))}
      </section>
      {visible.length === 0 && (
        <div className="border-border bg-card rounded-xl border px-5 py-14 text-center">
          <Bell className="text-muted-foreground mx-auto size-8" />
          <h2 className="mt-3 font-medium">Vous etes a jour</h2>
          <p className="text-muted-foreground mt-1 text-sm">Aucune notification non lue.</p>
        </div>
      )}
      <p className="text-muted-foreground text-center text-xs">
        Les textes affiches sont construits a partir du type de notification et de ses parametres.
      </p>
    </main>
  );
}

function NotificationCard({ notification }: { notification: DemoNotification }) {
  const content = notificationContent(notification);
  const Icon = content.icon;
  const paths = orgPaths(notification.organizationId);
  const href =
    notification.relatedObjectType === 'organization_obligation'
      ? `${paths.taxObligations}/${notification.relatedObjectId}`
      : notification.relatedObjectType === 'declaration_case'
        ? `${paths.declarationCases}/${notification.relatedObjectId}`
        : notification.relatedObjectType === 'invoice'
          ? paths.invoiceDetail(notification.relatedObjectId)
          : notification.relatedObjectType === 'accounting_entry'
            ? `${paths.accountingEntries}/${notification.relatedObjectId}`
            : notification.relatedObjectType === 'document'
              ? `${paths.documents}/documents/${notification.relatedObjectId}`
              : paths.settings;
  const targetLabel =
    notification.relatedObjectType === 'organization_obligation'
      ? 'Voir l echeance fiscale'
      : notification.relatedObjectType === 'declaration_case'
        ? 'Ouvrir la declaration'
        : notification.relatedObjectType === 'invoice'
          ? 'Ouvrir la facture'
          : notification.relatedObjectType === 'accounting_entry'
            ? 'Ouvrir l operation'
            : notification.relatedObjectType === 'document'
              ? 'Voir le document'
              : 'Voir le profil de l organisation';
  const date = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(notification.createdAt));
  return (
    <article
      className={`bg-card text-card-foreground hover:border-primary/30 rounded-xl border shadow-sm transition-colors ${notification.readAt ? 'border-border' : 'border-primary/25 bg-primary/[0.025]'}`}
    >
      <div className="flex gap-4 p-4 sm:p-5">
        <span
          className={`mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${content.tone}`}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{content.title}</h2>
            {notification.isDemonstration && (
              <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                Démo
              </span>
            )}
            {!notification.readAt && (
              <span className="bg-primary size-2 rounded-full" aria-label="Non lue" />
            )}
          </div>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed">{content.body}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-muted-foreground text-xs">{date}</span>
            <Link
              href={href}
              className="text-primary inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            >
              {targetLabel}
              <ChevronRight className="size-3.5" />
            </Link>
          </div>
        </div>
        <span className="text-muted-foreground hidden shrink-0 self-center text-xs sm:inline">
          {notification.readAt ? 'Lue' : 'Non lue'}
        </span>
      </div>
    </article>
  );
}

function notificationContent(notification: DemoNotification): {
  title: string;
  body: string;
  icon: LucideIcon;
  tone: string;
} {
  const p = notification.params;
  switch (notification.type) {
    case 'tax.obligation_due':
      return p.scope === 'cnps_demo'
        ? {
            title: 'Echéance CNPS de démonstration proche',
            body: `${p.name ?? 'Cotisations CNPS'} — échéance fictive prévue le ${p.dueDate ? formatDate(p.dueDate) : 'date à confirmer'}; date à confirmer.`,
            icon: CircleAlert,
            tone: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
          }
        : {
            title: 'Echeance fiscale proche',
            body: `${p.name ?? 'Obligation fiscale'} arrive a echeance le ${p.dueDate ? formatDate(p.dueDate) : 'date à confirmer'}.`,
            icon: CircleAlert,
            tone: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
          };
    case 'declaration.review_required':
      return {
        title: 'Dossier CNPS à réviser',
        body: `Le dossier ${p.reference} attend une vérification interne. Aucune demande officielle n’est impliquée.`,
        icon: FileText,
        tone: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
      };
    case 'declaration.correction_requested':
      return {
        title: 'Correction demandee',
        body: `Le dossier ${p.reference} requiert une action : ${p.reason}`,
        icon: ShieldAlert,
        tone: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
      };
    case 'invoice.payment_received':
      return {
        title: 'Reglement de facture recu',
        body: `${p.party} a regle ${p.amount} sur la facture ${p.reference}.`,
        icon: ReceiptText,
        tone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
      };
    case 'accounting.receipt_missing':
      return {
        title: 'Justificatif manquant',
        body: `Ajoutez une piece a ${p.reference} : ${p.description}.`,
        icon: FileText,
        tone: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
      };
    case 'organization.verification_action_required':
      return {
        title: 'Verification a completer',
        body: `${p.name} : ${p.detail}`,
        icon: ShieldAlert,
        tone: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
      };
    default:
      return {
        title: 'Document analyse',
        body: `L analyse antivirus de ${p.name} est terminee.`,
        icon: Sparkles,
        tone: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
      };
  }
}

export function DemoNotificationPreferencesPage() {
  const groups = [...new Set(demoNotificationEvents.map((event) => event.category))];
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 lg:py-8">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Link
          href={mePaths.notifications}
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowRight className="size-4 rotate-180" /> Notifications
        </Link>
        <span>/</span>
        <span>Preferences</span>
      </div>
      <header>
        <p className="text-primary text-sm font-medium">VOTRE COMPTE</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Preferences de reception
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Choisissez les canaux utilises pour chaque type d alerte.
        </p>
      </header>
      <div className="border-border text-muted-foreground rounded-xl border bg-blue-500/5 px-4 py-3 text-sm">
        <span className="text-foreground font-medium">Mode demonstration :</span> ces reglages
        illustrent la table notification_preferences et ne sont pas enregistres.
      </div>
      <section className="border-border bg-card text-card-foreground overflow-hidden rounded-xl border shadow-sm">
        <div className="border-border flex items-center gap-2 border-b px-5 py-4">
          <Settings2 className="text-primary size-4" />
          <h2 className="font-semibold">Canaux par type d evenement</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <tr>
                <th className="px-5 py-3 font-medium">Categorie</th>
                <th className="px-4 py-3 font-medium">Evenement</th>
                {(['in_app', 'email', 'sms', 'push'] as const).map((channel) => (
                  <th key={channel} className="px-3 py-3 text-center font-medium">
                    {channelLabels[channel]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {groups.map((category) => (
                <PreferenceGroup key={category} category={category} />
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-border text-muted-foreground border-t px-5 py-3 text-xs">
          La reception dans l application est active pour tous les evenements de demonstration.
        </div>
      </section>
      <Link
        href={mePaths.notifications}
        className="text-primary inline-flex items-center gap-2 text-sm font-medium hover:underline"
      >
        Retourner aux notifications <ArrowRight className="size-4" />
      </Link>
    </main>
  );
}

function PreferenceGroup({ category }: { category: string }) {
  const events = demoNotificationEvents.filter((event) => event.category === category);
  return (
    <>
      {events.map((event, index) => (
        <tr key={event.eventType} className="hover:bg-muted/25">
          {index === 0 && (
            <th
              scope="rowgroup"
              rowSpan={events.length}
              className="text-muted-foreground w-40 px-5 py-4 align-top text-xs font-semibold uppercase tracking-wide"
            >
              {category}
            </th>
          )}
          <td className="px-4 py-4 font-medium">
            {event.label}
            <span className="text-muted-foreground mt-1 block font-mono text-xs font-normal">
              {event.eventType}
            </span>
          </td>
          {(['in_app', 'email', 'sms', 'push'] as const).map((channel) => {
            const preference = demoNotificationPreferences.find(
              (item) => item.eventType === event.eventType && item.channel === channel,
            );
            return (
              <td key={channel} className="px-3 py-4 text-center">
                {preference?.isEnabled ? (
                  <span className="mx-auto inline-flex size-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                    <Check className="size-4" />
                    <span className="sr-only">Active</span>
                  </span>
                ) : (
                  <span className="bg-muted text-muted-foreground mx-auto inline-flex size-7 items-center justify-center rounded-full">
                    <span className="bg-muted-foreground/40 size-1.5 rounded-full" />
                    <span className="sr-only">Desactive</span>
                  </span>
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${value}T12:00:00`));
}
